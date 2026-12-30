/* Koruk Asistan — Okul Asistanı: köşedeki baykuş ve hatırlatma balonu.
 * Ana sayfa dışında da köşede durur: dokununca açık sayfanın ya da menünün bilgisini, bekleyen işlerini ve yapılış adımlarını gösterir (okul-asistani-yardim.js).
 * Ne söyleneceğine okul-asistani-core.js karar verir; burada veri toplanır, balon çizilir, yanıt saklanır.
 * Yanıtlar kullanıcının kendi tercih belgesinde (KaPrefs → oy_kullaniciTercihleri) durur; telefonda "Yazdım" denen konu bilgisayarda da sorulmaz. */
(function(global){
'use strict';
if(global.OkulAsistani)return;
const C=global.OkulAsistaniCore,Q=global.OkulAsistaniSoru,R=global.OkulAsistaniRehber,Y_=global.OkulAsistaniYardim,V=global.OkulAsistaniVeri||{YENILIKLER:[],ONERILER:[]};if(!C)return;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr=t=>{const v=global.AppStore?.data?.(t);return Array.isArray(v)?v:[]};
const user=()=>global.AKTIF_KULLANICI||global.AppStore?.get?.('session.user')||{};
const tid=()=>String(user().bagliOgretmenId||user().ogretmenId||'');
const rol=()=>global.AppNav?.role?.()==='idareci'?'idareci':'ogretmen';
/* Karşılama kartındaki hitapla aynı: "Sedat Bey", "Fatma Hanım". */
const hitap=()=>{try{return global.DashboardModule?.hitap?.()||''}catch(_){return''}};
const uyari=e=>console.warn('[Okul asistanı]',e?.message||e);
const adSoyad=o=>`${o?.ad||''} ${o?.soyad||''}`.trim()||o?.adSoyad||'';
const resim=k=>`<img src="assets/tema/simge/${k}.webp?v=2" alt="" width="40" height="40" loading="lazy">`;

/* ── kişisel durum: kapatılan konular, verilen yanıtlar, açılmış sayfalar ── */
let S=null,sahip='',dinleme=null,yazma=0;
const anahtar=()=>`asistan:${user().uid||'-'}`;
const bos=()=>({gun:{iso:'',b:[],s:[]},k:{},kapali:[],kt:0,acilan:[]});
let Y=null; /* yalnız bu cihaz: son gösterim, günlük sayı, kısa ertelemeler */
function yukle(){
  const uid=user().uid||'';if(S&&sahip===uid)return;
  sahip=uid;const oku=(k,d)=>{try{return{...d,...JSON.parse(global.KaPrefs?.get(k,'')||'{}')}}catch(_){return d}};
  S=oku(anahtar(),bos());Y=oku(anahtar()+':cihaz',{son:0,gun:'',n:0,hafta:'',kesif:0,e:{}});
  try{dinleme?.()}catch(_){}dinleme=null;
}
function dinle(){if(!dinleme&&S)dinleme=global.KaPrefs?.remoteListen?.(v=>birlestir(v?.asistan))||null}
function birlestir(r){
  if(!r||!S)return;let degisti=false;
  if(r.gun?.iso===S.gun.iso){const b=[...new Set([...S.gun.b,...(r.gun.b||[])])];if(b.length>S.gun.b.length){S.gun.b=b;degisti=true}const s=[...new Set([...(S.gun.s||[]),...(r.gun.s||[])])];if(s.length>(S.gun.s||[]).length){S.gun.s=s;degisti=true}}
  else if(r.gun?.iso>S.gun.iso){S.gun={iso:r.gun.iso,b:[...(r.gun.b||[])],s:[...(r.gun.s||[])]};degisti=true}
  Object.entries(r.k||{}).forEach(([k,v])=>{if(S.k[k]===undefined||(S.k[k]!==0&&(v===0||v>S.k[k]))){S.k[k]=v;degisti=true}});
  if((r.kt||0)>S.kt){S.kapali=[...(r.kapali||[])];S.kt=r.kt;degisti=true}
  const a=[...new Set([...S.acilan,...(r.acilan||[])])];if(a.length>S.acilan.length){S.acilan=a;degisti=true}
  if(degisti){yerelYaz();if(acik&&durum(acik.id)==='bitti')kucul();else bakIste()}
}
function yerelYaz(){global.KaPrefs?.set(anahtar(),JSON.stringify(S));global.KaPrefs?.set(anahtar()+':cihaz',JSON.stringify(Y))}
function yaz(){yerelYaz();clearTimeout(yazma);const uid=sahip;yazma=setTimeout(()=>{if((user().uid||'')===uid)global.KaPrefs?.remoteSet?.({asistan:S})},1200)}
const bugun=()=>C.iso(new Date());
function gunHazir(){const g=bugun();if(S.gun.iso!==g)S.gun={iso:g,b:[],s:[]};if(Y.gun!==g){Y.gun=g;Y.n=0;Y.e={}}const d=new Date();d.setDate(d.getDate()-(d.getDay()+6)%7);const h=C.iso(d);if(Y.hafta!==h){Y.hafta=h;Y.kesif=0}}
function durum(id){if(S.gun.b.includes(id)||S.k[id]===0)return'bitti';return Math.max(Number(S.k[id])||0,Number(Y.e[id])||0)>Date.now()?'bekle':''}
function bitir(id,gunluk){gunHazir();if(gunluk||/^(kaz|nobet|evrak|idare):/.test(id)){if(!S.gun.b.includes(id))S.gun.b=[...S.gun.b,id]}else S.k[id]=0;yaz()}
/* Aynı gün içindeki erteleme yalnız cihazda, daha uzunu hesapta tutulur. */
/* "Sonra" ya da × ile kapatılan konu gün boyunca rozette sayılır; hesapta tutulduğu için telefonda ve bilgisayarda aynıdır. */
function sonrayaBirak(id){gunHazir();if(!(S.gun.s||[]).includes(id))S.gun.s=[...(S.gun.s||[]),id];yaz()}
const ertelenenler=()=>saatlik?C.ertelenenler(C.adaylar(ctx()),S.gun.s):[];
function ertele(id,sure){if(sure<20*3600000){Y.e[id]=Date.now()+sure;yerelYaz()}else{S.k[id]=Date.now()+sure;yaz()}}

/* ── veri ── */
const sinifAd=x=>x?.sinif||x?.sinifAdi||x?.sube||'',dersAd=x=>x?.ders||x?.dersAdi||x?.brans||'';
const ders=x=>({saat:Number(x.saat??x.dersSaati)||0,sinif:sinifAd(x),ders:dersAd(x),ham:x});
const GUNLER=['pazar','pazartesi','sali','carsamba','persembe','cuma','cumartesi'];
const yerAdi=n=>n.yerAdi||arr('nobetYerleri').find(y=>y.id===n.yerId)?.ad||'';
const izinli=(id,g)=>!!id&&[...arr('ogretmenIzinleri'),...arr('personelIzinler')].some(x=>{if(x.ogretmenId!==id&&x.personelId!==id)return false;const a=String(x.baslangic||x.baslangicTarihi||'').slice(0,10),b=String(x.bitis||x.bitisTarihi||a).slice(0,10);return a&&a<=g&&g<=b});
let ekVeri=''; /* oturma planları ve sınav analizleri günde bir kez çekilir */
async function ekHazirla(){
  const k=`${user().uid}|${bugun()}`,SE=global.SyncEngine,COL=global.COL;if(ekVeri===k||!SE||!COL||!user().uid)return;ekVeri=k;
  const id=tid(),l=[];
  if(id&&arr('siniflar').some(s=>String(s.sinifOgretmeniId||'')===id)&&COL.sinifOturma){SE.register('sinifOturma',COL.sinifOturma);l.push('sinifOturma')}
  if(id&&COL.sinavAnalizleri){const uid=user().uid;SE.register('sinavAnalizleri',COL.sinavAnalizleri,{query:q=>q.where('sahipUid','==',uid)});l.push('sinavAnalizleri')}
  if(!l.length)return;
  try{await SE.localHydrate(l);if(navigator.onLine){await SE.sync?.(l,{force:true,full:true});l.forEach(t=>hazir.add(t))}}catch(e){uyari(e)}
  bakIste();
}
const hazir=new Set();
function ctx(){
  const now=new Date(),g=bugun(),id=tid(),u=user(),st=global.SchoolLiveStatus?.status?.(now)||{mode:'empty',segments:[]},prog=arr('dersProgrami'),benim=id?prog.filter(x=>String(x.ogretmenId||'')===id).map(ders):[],bugunku=prog.length?new Set(prog.filter(x=>C.dersKey(x.gun)===GUNLER[now.getDay()])):new Set(),nobet=arr('nobetAtamalari'),idareci=rol()==='idareci',ayar=arr('hatirlatmaAyarlari').find(x=>x.id==='ayarlar')||{};
  const sinifim=id?arr('siniflar').filter(s=>String(s.sinifOgretmeniId||'')===id).map(s=>({id:s.id,ad:s.ad||'',ogrenci:arr('veliler').filter(v=>v.sinifId===s.id).length})):[];
  const belirli=arr('belirliGunler');
  return{now,st,tid:id,rol:rol(),admin:u.admin===true,izinli:izinli(id,g),durum,kapali:S.kapali,acilan:S.acilan,
    nobetler:id?nobet.filter(n=>String(n.ogretmenId||'')===id).map(n=>({id:n.id,tarih:String(n.tarih||'').slice(0,10),yer:yerAdi(n),dolu:!!n.defterDolduruldu})):[],
    nobetArkadas:nobet.filter(n=>String(n.tarih||'').slice(0,10)===g&&String(n.ogretmenId||'')!==id&&n.ogretmenAdSoyad).map(n=>`${n.ogretmenAdSoyad}${yerAdi(n)?` (${yerAdi(n)})`:''}`),
    dersler:benim.filter(d=>bugunku.has(d.ham)&&d.saat),tumDersler:benim,
    kazanim:b=>{try{return global.DashboardModule?.teacherLessonOutcomes?.({sinif:b.sinif,ders:b.ders})?.items?.slice(0,1)||[]}catch(e){uyari(e);return[]}},
    haftalar:Array.isArray(ayar.yaziliHaftalari)?ayar.yaziliHaftalari:[],sinavlar:arr('sinavlar'),analizler:hazir.has('sinavAnalizleri')?arr('sinavAnalizleri'):null,oturma:hazir.has('sinifOturma')?new Set(arr('sinifOturma').map(x=>String(x.id))):null,sinifim,
    belirli:id?belirli.filter(b=>(b.ogretmenIdler||[]).map(String).includes(id)).map(b=>({id:b.id,ad:b.ad||'Etkinlik',bas:String(b.tarihBaslangic||'').slice(0,10),bit:String(b.tarihBitis||'').slice(0,10),yapildi:!!(b.kontroller||[])[0],teslim:!!b.ogretmenTeslim?.[id]})):[],
    evraklar:(global.DashboardModule?.collectReminders?.()||[]).filter(r=>!['nobet','sinav','belirliGunler'].includes(r.kaynak)),
    idare:idareci?{defter:nobet.filter(n=>String(n.tarih||'').slice(0,10)===g&&!n.defterDolduruldu&&n.ogretmenAdSoyad).map(n=>n.ogretmenAdSoyad),dersler:u.admin===true?prog.map(ders):null,teslim:belirli.filter(b=>!(b.kontroller||[])[0]&&Object.keys(b.ogretmenTeslim||{}).length).map(b=>b.ad||'Etkinlik')}:null,
    yenilikler:V.YENILIKLER,oneriler:V.ONERILER,acilir:id2=>{const n=global.AppNav,t=n?.tool?.(id2);return!!t&&n.toolAllowed?.(t)!==false}};
}
/* Ders zili çalarken yalnız o saatte dersi olmayan rahatsız edilebilir. */
const derste=c=>c.st.mode==='lesson'&&c.dersler.some(d=>d.saat===Number(c.st.period));
const anaSayfa=()=>!!document.querySelector('#v2ModuleRoot [data-dashboard-module]');
/* Açık yer: {id, ad} bir sayfa ya da {menu, ad, sayfalar} bir menü; ana sayfada null. */
let gorunum=null;
function yer(){
  const v=gorunum,n=global.AppNav;if(!v||anaSayfa()||!n)return null;
  if(v.kind==='nav'){const m=String(v.page||'').startsWith('menu:')?n.menu?.(v.page.slice(5)):null;return{menu:v.page,ad:m?.ad||v.title||'Menü',sayfalar:m?.tools||[]}}
  if(v.kind==='search')return{id:'search',ad:'Arama'};
  if(v.kind!=='route')return null;
  const a=v.name==='settings'&&v.page?`settings:${v.page}`:'';if(a&&R.AYARLAR[a])return{id:a,ad:R.AYARLAR[a][0]};
  const t=n.findTool?.(v.name,v.page)||n.findTool?.(v.name,'');return t&&Y_?.bul(t.id)?{id:t.id,ad:t.label}:null;
}
const suz=id=>({yonetim:rol()==='idareci'||user().admin===true,metin:id&&yer()?.id===id?document.getElementById('v2ModuleRoot')?.innerText||'':''});
const sayfadaAcik=()=>!!S&&!S.kapali.includes('sayfa')&&!!yer();
const gorunsun=()=>!!user().uid&&(anaSayfa()||sayfadaAcik());
/* Bu sayfalarla ilgili bekleyen işler: asistanın kendi konuları ve hatırlatma kayıtları. */
function sayfaIsleri(idler){
  const s=new Set(idler);if(!s.size||!saatlik)return[]; /* okul verisi hazır olmadan iş saymaz */const c=ctx(),l=C.adaylar({...c,evraklar:[]}).filter(a=>(Y_.KONU[a.konu]||[]).some(k=>s.has(k))).map(a=>({ad:a.baslik,alt:a.bilgi?.ad||'',simge:a.bilgi?.simge||a.satirlar?.[0]?.simge||'1f4d6',aday:a}));
  c.evraklar.forEach(r=>{const t=global.AppNav?.findTool?.(r.module,r.page);if(t&&s.has(t.id))l.push({ad:r.baslik,alt:r.gunFarki<0?`${-r.gunFarki} gün geçti`:r.gunFarki===0?'Bugün son gün':`${r.gunFarki} gün kaldı`,simge:'1f4c2',calis:r.git})});
  return l;
}
function musait(){
  if(document.hidden||!user().uid||!document.getElementById('app')||document.getElementById('app').hidden)return false;
  if(document.querySelector('.ka-modal-backdrop,.ka-notification-popover,[aria-modal="true"]:not([hidden]),.ka-report-customizer-backdrop')||document.fullscreenElement)return false;
  const a=document.activeElement;return!(a&&a!==document.body&&(/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)||a.isContentEditable)&&!kap?.contains(a));
}

/* "Bana sorun": bütün bilgi cihazdaki AppStore'dan; hiçbir yere gönderilmez. */
function soruVeri(){
  const now=new Date(),st=global.SchoolLiveStatus?.status?.(now)||{},nav=global.AppNav,g=GUNLER,hm=s=>`${String(Math.floor(s/3600)).padStart(2,'0')}:${String(Math.floor(s%3600/60)).padStart(2,'0')}`,sinif=new Map(arr('siniflar').map(x=>[x.id,x.ad||''])),ogrenciAcik=global.PermissionService?.can?.('people.students','read')!==false;
  return{now,tid:tid(),simdi:st.mode==='lesson'?Number(st.period):0,
    saatler:(global.SchoolLiveStatus?.schedule?.()||[]).filter(x=>x.type==='lesson').map(x=>({saat:Number(x.period),bas:hm(x.start),bit:hm(x.end)})),
    ogretmenler:arr('ogretmenler').map(o=>({id:o.id,ad:adSoyad(o),brans:o.brans||''})).filter(o=>o.ad),
    siniflar:arr('siniflar').map(x=>({id:x.id,ad:x.ad||'',ogretmenId:x.sinifOgretmeniId||''})).filter(x=>x.ad),
    program:arr('dersProgrami').map(x=>({ogretmenId:x.ogretmenId||'',gun:g.indexOf(C.dersKey(x.gun)),saat:Number(x.saat??x.dersSaati)||0,sinif:sinifAd(x),ders:dersAd(x)})),
    nobetler:arr('nobetAtamalari').map(n=>({tarih:String(n.tarih||'').slice(0,10),ogretmenId:n.ogretmenId||'',ad:n.ogretmenAdSoyad||'',yer:yerAdi(n)})),
    sinavlar:arr('sinavlar').map(x=>({id:x.id,ders:x.ders||'',siniflar:String(x.siniflar||x.sinif||'').split(',').map(y=>y.trim()).filter(Boolean),tarih:String(x.tarih||'').slice(0,10),saat:x.dersSaati||''})),
    ogrenciler:ogrenciAcik?arr('veliler').map(o=>({id:o.id,ad:o.ogrenciAdi||'',no:o.ogrenciNo||'',sinifId:o.sinifId||'',sinif:sinif.get(o.sinifId)||''})).filter(o=>o.ad):null,
    belirli:arr('belirliGunler').map(b=>({ad:b.ad||'Etkinlik',bas:String(b.tarihBaslangic||'').slice(0,10),bit:String(b.tarihBitis||'').slice(0,10),ogretmenler:b.ogretmenIdler||[]})).filter(b=>b.bas),
    tatiller:arr('resmiTatiller').map(t=>({tarih:String(t.tarih||'').slice(0,10),ad:String(t.ad||t.aciklama||'').trim()})),
    yemek:gun=>global.DashboardModule?.gunYemegi?.(gun)||[],
    /* İzin türü yalnız idareye söylenir. */
    izinliler:gun=>arr('ogretmenler').filter(o=>izinli(o.id,gun)).map(o=>({ad:adSoyad(o),alt:rol()==='idareci'?arr('ogretmenIzinleri').find(x=>x.ogretmenId===o.id&&String(x.baslangic||'')<=gun&&gun<=String(x.bitis||x.baslangic||''))?.tur||'':''})),
    kazanim:x=>{try{return global.DashboardModule?.teacherLessonOutcomes?.({sinif:x.sinif,ders:x.ders})?.items||[]}catch(e){uyari(e);return[]}},
    yonetici:rol()==='idareci',eksikler:eksikIsler,acik:yer()?.id||'',suz,
    hava:(()=>{const l=String(global.SchoolLiveStatus?.weatherCard?.()?.label||'').split('. Ayrıntı')[0];return/derece/.test(l)?`${l}.`:''})(),
    adlar:Object.fromEntries((nav?.catalog?.()||[]).map(t=>[t.id,t.label])),sayfa:sayfaBilgisi};
}
/* Ayar sayfalarından yalnız yönetime açık olanlar settings.js'teki activeAllowed ile aynıdır. */
const YONETIM_AYARI=new Set(['users','statistics','roles','app','storage','social']);
function sayfaBilgisi(id){
  if(id.startsWith('settings:')){const k=id.slice(9),a=R.AYARLAR[id];return a?{ad:a[0],alt:'Ayarlar',simge:'2699',izin:rol()==='idareci'||!YONETIM_AYARI.has(k)}:null}
  const t=global.AppNav?.tool?.(id);return t?{ad:t.label,alt:t.sub||'',izin:global.AppNav.toolAllowed(t)}:null;
}
function eksikIsler(id){
  const D=global.DashboardModule,haric=['nobet','sinav','belirliGunler'],al=k=>(D?.collectReminders?.(14,k)||[]).filter(r=>!haric.includes(r.kaynak));
  if(!id)return C.eksikler({now:new Date(),durum:()=>'',evraklar:al('')});
  if(id===tid())return C.eksikler({...ctx(),evraklar:al(id)});
  /* Başka bir öğretmen (yalnız idare sorar): kendi işaretleri bilinmez, okul kayıtlarına bakılır. İdarenin aylık işleri öğretmene yazılmaz. */
  const p=arr('dersProgrami').filter(x=>String(x.ogretmenId||'')===id).map(ders),ayar=arr('hatirlatmaAyarlari').find(x=>x.id==='ayarlar')||{};
  return C.eksikler({now:new Date(),tid:id,durum:()=>'',evraklar:al(id).filter(r=>r.kaynak!=='periyodik'),tumDersler:p,sinavlar:arr('sinavlar'),haftalar:Array.isArray(ayar.yaziliHaftalari)?ayar.yaziliHaftalari:[],
    nobetler:arr('nobetAtamalari').filter(n=>String(n.ogretmenId||'')===id).map(n=>({id:n.id,tarih:String(n.tarih||'').slice(0,10),yer:yerAdi(n),dolu:!!n.defterDolduruldu})),
    belirli:arr('belirliGunler').filter(b=>(b.ogretmenIdler||[]).map(String).includes(id)).map(b=>({id:b.id,ad:b.ad||'Etkinlik',bas:String(b.tarihBaslangic||'').slice(0,10),bit:String(b.tarihBitis||'').slice(0,10),yapildi:!!(b.kontroller||[])[0],teslim:!!b.ogretmenTeslim?.[id]}))});
}
const ORNEK={ogretmen:['Eksik evraklarım neler?','Ne zaman nöbetçiyim?','Sınıf listesi oluştur'],idareci:['Hangi öğretmenlerin eksiği var?','Bugün kim nöbetçi?','Sınıf listesi oluştur']};
const soruKutusu=(ornek=true,yerel='')=>`<form class="ka-asistan__sor" data-as-sor><input type="search" name="soru" maxlength="160" autocomplete="off" enterkeyhint="send" aria-label="Sorunuz" placeholder="${yerel||'Bana sorun…'}"><button type="submit" class="ka-btn">Sor</button></form>${ornek?`<div class="ka-asistan__ornek">${ORNEK[rol()].map(x=>`<button type="button" data-as="ornek">${esc(x)}</button>`).join('')}</div>`:''}`;
const adimHtml=l=>l?.length?`<ol class="ka-asistan__adim">${l.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`:'';
function sor(metin){
  const t=String(metin||'').trim();if(!t||!Q)return;clearTimeout(zaman);acik=null;panelAcik=true;
  let y;try{y=Q.yanitla(t,soruVeri())}catch(e){uyari(e);y={baslik:'Buna şu an bakamadım. Başka türlü sorar mısınız?',satirlar:[]}}
  sor.satirlar=y.satirlar;const ic=s=>`${resim(s.simge||'1f4c2')}<span><b>${esc(s.ad)}</b>${s.alt?`<small>${esc(s.alt)}</small>`:''}</span>`;
  goster(`${kapatD}<p class="ka-asistan__soru">${esc(t)}</p><h3>${esc(y.baslik)}</h3>${adimHtml(y.adimlar)}${y.satirlar.length?`<div class="ka-asistan__liste">${y.satirlar.map((s,i)=>s.git||s.sayfa||s.ogrenci||s.ogretmen||s.calis||s.soru||s.yazili||s.analiz||s.hava?`<button type="button" class="ka-asistan__satir" data-as="yanit" data-i="${i}">${ic(s)}<i aria-hidden="true">›</i></button>`:`<div class="ka-asistan__bilgi">${ic(s)}</div>`).join('')}</div>`:''}${soruKutusu(!!y.bos&&!y.adimlar)}`,'is-panel');
  kap.querySelector('.ka-asistan__balon').scrollTop=0;
  if(y.ac)zaman=setTimeout(()=>yanitAc(y.satirlar[0]).catch(e=>{uyari(e);global.toast?.('Sayfa açılamadı. Lütfen yeniden deneyin.')}),900);
}
async function yanitAc(s){
  if(s.soru)return sor(s.soru);
  if(s.hava){kucul();return global.SchoolLiveStatus?.openWeather?.()}
  if(s.calis){kucul();return s.calis()}
  if(s.yazili){await git('academic',{page:'written',title:'Yazılı Sınavlar'});return global.AcademicModule?.yeniYazili?.(s.yazili)}
  if(s.analiz){await sayfaAc('sinav-analizi');return global.SinavAnaliziModule?.sec?.(s.analiz)}
  if(s.sayfa){
    if(s.sinif&&s.sayfa==='class-seats'){await sayfaAc(s.sayfa);return global.TransportModule?.openClassSeating?.(s.sinif.id)}
    if(s.sinif&&s.sayfa==='student-list')return listeAc(s.sinif.ad);
    return sayfaAc(s.sayfa);
  }
  if(s.git){const[modul,page,title,id]=s.git;kucul();return id?global.ShellUI?.kayitAc?.({module:modul,page,routeTitle:title,id}):git(modul,{page,title})}
  if(s.ogrenci){await git('people',{page:'students',title:'Öğrenciler'});return global.PeopleModule?.openStudent?.(s.ogrenci)}
  if(s.ogretmen){await git('people',{page:'teachers',title:'Öğretmenler'});return global.PeopleModule?.openTeacherDetail?.(s.ogretmen)}
}

/* ── ekran ── */
let kap=null,acik=null,panelAcik=false,zaman=0,istek=0;
function kapsayici(){
  if(kap?.isConnected)return kap;
  kap=document.createElement('aside');kap.id='okulAsistani';kap.className='ka-asistan';kap.hidden=true;kap.setAttribute('aria-label','Okul asistanı');
  kap.innerHTML='<button type="button" class="ka-asistan__baykus" data-as="panel" aria-label="Okul asistanını aç" aria-expanded="false"><span></span></button><div class="ka-asistan__balon" role="status" aria-live="polite" hidden></div>';
  kap.addEventListener('click',tikla);kap.addEventListener('submit',e=>{const f=e.target.closest('[data-as-sor]');if(!f)return;e.preventDefault();sor(f.elements.soru.value)});document.body.appendChild(kap);return kap;
}
function goster(html,sinif=''){
  const k=kapsayici(),b=k.querySelector('.ka-asistan__balon');k.hidden=false;k.className=`ka-asistan is-acik ${sinif}`;b.hidden=false;b.innerHTML=html;
  k.querySelector('.ka-asistan__baykus').setAttribute('aria-expanded','true');
  b.classList.remove('is-gel');void b.offsetWidth;b.classList.add('is-gel');
}
const kapatD='<button type="button" class="ka-asistan__kapat" data-as="kapat" aria-label="Kapat">×</button>';
function balonHtml(a){
  const satir=(s,i)=>`<button type="button" class="ka-asistan__satir" data-as="satir" data-i="${i}">${resim(s.simge||'1f4c2')}<span><b>${esc(s.ad)}</b>${s.alt?`<small>${esc(s.alt)}</small>`:''}</span><i aria-hidden="true">›</i></button>`;
  return`${kapatD}<h3>${esc(C.hitapli(a.baslik,hitap(),a.ozel))}</h3>${a.bilgi?`<div class="ka-asistan__bilgi">${resim(a.bilgi.simge)}<span><b>${esc(a.bilgi.ad)}</b>${a.bilgi.alt?`<small>${esc(a.bilgi.alt)}</small>`:''}</span></div>`:''}${a.satirlar?`<div class="ka-asistan__liste">${a.satirlar.map(satir).join('')}</div>`:''}${a.secim?`<div class="ka-asistan__liste">${a.secim.map(s=>`<label class="ka-asistan__secim"><input type="checkbox" value="${esc(s.id)}"><span><b>${esc(s.ad)}</b>${s.alt?`<small>${esc(s.alt)}</small>`:''}</span></label>`).join('')}</div>`:''}<div class="ka-asistan__dugmeler">${a.dugmeler.map((d,i)=>`<button type="button" class="ka-btn${i?' ka-btn--secondary':''}" data-as="dugme" data-i="${i}">${esc(d.ad)}</button>`).join('')}</div>`;
}
function soyle(a,kendi=false){
  clearTimeout(zaman);acik=a;panelAcik=false;goster(balonHtml(a));
  if(!kendi){gunHazir();Y.son=Date.now();if(!C.ANLIK.has(a.konu))Y.n++;if(a.konu==='kesif')Y.kesif++;yerelYaz()}
}
function kucul(){
  clearTimeout(zaman);if(acik||panelAcik){Y.son=Date.now();yerelYaz()}acik=null;panelAcik=false;const k=kapsayici();k.className='ka-asistan';k.querySelector('.ka-asistan__baykus').setAttribute('aria-expanded','false');
  const b=k.querySelector('.ka-asistan__balon');b.hidden=true;b.innerHTML='';konumla();
}
/* Ana sayfada sağ alttadır; öteki sayfalarda telefonda sol alta geçer, kaydırınca kenara çekilir. Kırmızı rozet: bugün ertelenip henüz tamamlanmayan iş sayısı. */
function konumla(){
  const k=kapsayici(),y=yer();k.hidden=!gorunsun();k.classList.toggle('is-sayfa',!!y);
  const b=k.querySelector('.ka-asistan__baykus');let n=0;if(!k.hidden&&!acik&&!panelAcik)try{n=ertelenenler().length}catch(e){uyari(e)}
  if(n)b.dataset.sayi=n;else delete b.dataset.sayi;b.setAttribute('aria-label',`${y?`Okul asistanı: ${y.ad} hakkında yardım`:'Okul asistanını aç'}${n?`, ertelediğiniz ${n} iş`:''}`);
}
function yanitla(metin){acik=null;panelAcik=false;goster(`<h3>${esc(C.hitapli(metin,hitap()))}</h3>`,'is-yanit');clearTimeout(zaman);zaman=setTimeout(kucul,2200)}
/* Açık sayfanın ya da menünün paneli */
function sayfaPaneli(y){
  clearTimeout(zaman);acik=null;panelAcik=true;gunHazir();ekHazirla();
  const isler=sayfaIsleri(y.id?[y.id]:y.sayfalar.map(t=>t.id)).slice(0,4),var_=new Set(isler.map(x=>x.aday?.id)),geri=ertelenenler().filter(a=>!var_.has(a.id)).map(a=>({ad:a.baslik,alt:a.bilgi?.ad||'',simge:a.bilgi?.simge||a.satirlar?.[0]?.simge||'1f4d6',aday:a})),satir=(s,i,as)=>`<button type="button" class="ka-asistan__satir" data-as="${as}" data-i="${i}">${resim(s.simge||'1f4c2')}<span><b>${esc(s.ad)}</b>${s.alt?`<small>${esc(s.alt)}</small>`:''}</span><i aria-hidden="true">›</i></button>`;
  sayfaPaneli.isler=[...isler,...geri];let ic='';
  const isHtml=isler.length?`<h4>${isler.length===1?'Bekleyen işiniz':'Bekleyen işleriniz'}</h4><div class="ka-asistan__liste">${isler.map((s,i)=>satir(s,i,'sayfais')).join('')}</div>`:'',geriHtml=geri.length?`<h4>Bugün ertelediğiniz</h4><div class="ka-asistan__liste">${geri.map((s,i)=>satir(s,isler.length+i,'sayfais')).join('')}</div>`:'';
  if(y.id){
    const h=Y_.bul(y.id,suz(y.id)),canli=h[rol()];let c=null;if(canli)try{c=Q?.yanitla(canli,soruVeri())}catch(e){uyari(e)}
    if(c&&!c.bos&&!c.adimlar){sor.satirlar=c.satirlar.filter(s=>s.sayfa!==y.id).slice(0,4);ic+=`<div class="ka-asistan__canli"><b>${esc(c.baslik)}</b>${sor.satirlar.length?`<ul>${sor.satirlar.map(s=>`<li>${esc(s.ad)}${s.alt?`<small>${esc(s.alt)}</small>`:''}</li>`).join('')}</ul>`:''}</div>`}
    ic=`<p class="ka-asistan__soru">${esc(y.ad)}</p><h3>${esc(h.ne)}</h3>${ic}${isHtml}${h.adimlar.length?`<h4>Nasıl yapılır?</h4>${adimHtml(h.adimlar)}`:''}`;
  }else{
    const l=y.sayfalar.filter(t=>Y_.bul(t.id)).slice(0,12);
    ic=`<p class="ka-asistan__soru">${esc(y.ad)}</p><h3>${l.length?'Bu menüde şunları yapabilirsiniz:':'Aradığınız işi yazın, sayfasını bulayım.'}</h3>${isHtml}${l.length?`<div class="ka-asistan__liste">${l.map(t=>`<button type="button" class="ka-asistan__satir" data-as="menusayfa" data-id="${esc(t.id)}"><span><b>${esc(t.label)}</b><small>${esc(Y_.bul(t.id).ne)}</small></span><i aria-hidden="true">›</i></button>`).join('')}</div>`:''}`;
  }
  goster(`${kapatD}${ic}${geriHtml}${soruKutusu(false,y.id?'Bu sayfayla ilgili sorun…':'Ne yapmak istiyorsunuz?')}<div class="ka-asistan__alt">${kilavuzVar(y)?'<button type="button" class="ka-asistan__ayar" data-as="kilavuz">Ekran görüntülü anlatım</button>':''}<button type="button" class="ka-asistan__ayar" data-as="bugun">Bugünkü işlerim</button><button type="button" class="ka-asistan__ayar" data-as="gizle">Diğer sayfalarda görünme</button></div>`,'is-panel');
  kap.querySelector('.ka-asistan__balon').scrollTop=0;
}
/* Kılavuzda ekran görüntülü anlatımı olan sayfalar (guide-data.js eslesme). */
const KILAVUZ=new Set(['teachers','students','classes','written','trial','student-attendance','homework','grades','schedule','duty','food','food-audit','announcements','calendar','notes','evrak','committees','reports','settings','guide','about']);
const kilavuzVar=y=>!!y.id&&(KILAVUZ.has(y.id)||y.id.startsWith('settings:'))&&!!global.ShellUI?.openGuideHelp;
function panel(){
  clearTimeout(zaman);acik=null;panelAcik=true;gunHazir();ekHazirla();
  const tum=C.adaylar(ctx()).filter(a=>a.konu!=='kesif'),e=new Set(ertelenenler().map(a=>a.id)),l=[...tum.filter(a=>e.has(a.id)),...tum.filter(a=>!e.has(a.id))],k=C.adaylar({...ctx(),kapali:C.KONULAR.map(x=>x[0]).filter(x=>x!=='kesif')})[0];panel.liste=k?[...l,k]:l;
  const satir=(a,i)=>`<button type="button" class="ka-asistan__satir" data-as="aday" data-i="${i}">${resim(a.bilgi?.simge||a.satirlar?.[0]?.simge||'1f4d6')}<span><b>${esc(a.konu==='kesif'?a.bilgi.ad:a.baslik)}</b>${a.konu==='kesif'?`<small>${esc(a.bilgi.alt)}</small>`:a.bilgi||e.has(a.id)?`<small>${esc([e.has(a.id)?'Ertelediniz':'',a.bilgi?.ad].filter(Boolean).join(', '))}</small>`:''}</span><i aria-hidden="true">›</i></button>`;
  goster(`${kapatD}<h3>${esc(C.hitapli(l.length?'Bugün sizin için bunlar var:':'Bekleyen bir işiniz yok.',hitap()))}</h3>${l.length?`<div class="ka-asistan__liste">${l.map(satir).join('')}</div>`:''}${k?`<h4>İlginizi çekebilir</h4><div class="ka-asistan__liste">${satir(k,l.length)}</div>`:''}${soruKutusu()}<button type="button" class="ka-asistan__ayar" data-as="ayar">Neleri hatırlatacağımı seçin</button>`,'is-panel');
}

/* ── yanıtlar ── */
const git=async(modul,secenek)=>{kucul();return global.ShellUI?.routeModule?.(modul,secenek)};
/* Liste oluşturucuyu sorulan sınıf seçili açar. */
const listeAc=ad=>{global.OgrenciListeSinifi=ad;return sayfaAc('student-list')};
const sayfaAc=id=>{if(id.startsWith('settings:'))return git('settings',{page:id.slice(9),title:R.AYARLAR[id]?.[0]||'Ayarlar'});const t=global.AppNav?.tool?.(id);if(t)return git(t.route,{page:t.page||'',title:t.label})};
async function uygula(a,d){
  const id=d.anahtar||a.id;
  switch(d.is){
    case'bitti':bitir(id,a.gunluk);return yanitla(d.yanit||'Tamamdır.');
    case'sonra':ertele(a.id,d.sure);if(/^Sonra/.test(d.ad))sonrayaBirak(a.id);return yanitla('Tamam, sonra hatırlatırım.');
    case'sonraKonu':for(let i=0;i<Math.ceil(d.sure/86400000);i++){const g=new Date();g.setDate(g.getDate()+i);ertele(`${a.konu}:${C.iso(g)}`,d.sure)}return yanitla('Tamam, birkaç gün sormam.');
    case'defter':{const n=arr('nobetAtamalari').find(x=>x.id===d.atama);try{await global.DutyBookService.toggle(n,true);bitir(a.id);return yanitla(d.yanit)}catch(e){uyari(e);return yanitla('Şu an kaydedemedim, birazdan yeniden sorarım.')}}
    case'teslim':try{await global.DeviceData.update('belirliGunler',global.COL.belirliGunler,d.kayit,{ogretmenTeslim:{...(arr('belirliGunler').find(x=>x.id===d.kayit)?.ogretmenTeslim||{}),[tid()]:bugun()}});bitir(a.id);return yanitla(d.yanit)}catch(e){uyari(e);return yanitla('Şu an bildiremedim, birazdan yeniden sorarım.')}
    case'secimHepsi':case'secimSecili':{const l=d.is==='secimHepsi'?a.secim.map(x=>x.id):[...kap.querySelectorAll('.ka-asistan__secim input:checked')].map(x=>x.value);if(!l.length)return global.toast?.('Önce yazdığınız dersleri işaretleyin.');l.forEach(x=>bitir(x,true));if(l.length<a.secim.length){ertele(a.id,3600000);sonrayaBirak(a.id)}return yanitla(d.yanit)}
    case'git':if(d.bitir)bitir(a.id,a.gunluk);else ertele(a.id,d.sure||86400000);return git(d.git[0],{page:d.git[1],title:d.git[2]});
    case'sayfa':bitir(a.id,a.gunluk);return sayfaAc(d.sayfa);
    case'yazili':ertele(a.id,3600000);await git('academic',{page:'written',title:'Yazılı Sınavlar'});return global.AcademicModule?.yeniYazili?.(d.on);
    case'hafta':ertele(a.id,86400000);await git('academic',{page:'written',title:'Yazılı Sınavlar'});return global.AcademicModule?.yaziliHaftasi?.();
    case'analiz':ertele(a.id,d.sure);await sayfaAc('sinav-analizi');return global.SinavAnaliziModule?.sec?.(d.on);
    case'oturma':ertele(a.id,d.sure);await sayfaAc('class-seats');return global.TransportModule?.openClassSeating?.(d.sinif);
  }
}
function tikla(e){
  const b=e.target.closest('[data-as]');if(!b)return;const i=Number(b.dataset.i);
  const calis=p=>Promise.resolve(p).catch(x=>{uyari(x);global.toast?.('İşlem tamamlanamadı. Lütfen yeniden deneyin.')});
  if(b.dataset.as==='panel'){if(panelAcik||acik)return kucul();if(kap.classList.contains('is-kenarda'))kap.classList.remove('is-kenarda');const y=yer();return y?sayfaPaneli(y):panel()}
  if(b.dataset.as==='bugun')return panel();
  if(b.dataset.as==='kilavuz'){kucul();return calis(global.ShellUI.openGuideHelp())}
  if(b.dataset.as==='gizle')return goster(`${kapatD}<h3>Diğer sayfalarda görünmeyeyim mi?</h3><p class="ka-asistan__soru">Ana sayfada kalırım, hatırlatmalar sürer.</p><div class="ka-asistan__dugmeler"><button type="button" class="ka-btn" data-as="gizleme">Vazgeç</button><button type="button" class="ka-btn ka-btn--secondary" data-as="gizleOnay">Evet, görünme</button></div>`,'is-panel');
  if(b.dataset.as==='gizleme')return kucul();
  if(b.dataset.as==='gizleOnay'){konuAyarla('sayfa',false);kucul();return global.toast?.('Artık yalnız ana sayfada görüneceğim. Ayarlar, Okul asistanı bölümünden geri açabilirsiniz.',{sure:6000})}
  if(b.dataset.as==='menusayfa')return calis(sayfaAc(b.dataset.id));
  if(b.dataset.as==='sayfais'){const s=sayfaPaneli.isler[i];if(s.aday)return soyle(s.aday,true);kucul();return calis(s.calis?.())}
  if(b.dataset.as==='kapat'){if(acik)sonrayaBirak(acik.id);if(acik)ertele(acik.id,(Number(arr('hatirlatmaAyarlari').find(x=>x.id==='ayarlar')?.erteleSaat)||4)*3600000);return kucul()}
  if(b.dataset.as==='ayar')return calis(git('settings',{page:'reminders',title:'Okul asistanı'}));
  if(b.dataset.as==='ornek')return sor(b.textContent);
  if(b.dataset.as==='yanit')return calis(yanitAc(sor.satirlar[i]));
  if(b.dataset.as==='aday')return soyle(panel.liste[i],true);
  if(!acik)return;
  if(b.dataset.as==='dugme')return calis(uygula(acik,acik.dugmeler[i]));
  const s=acik.satirlar[i];if(s.aday)return soyle(s.aday,true);
  if(s.is==='evrak'){bitir(acik.id,true);kucul();return s.evrak.git?.()}
  if(s.is==='git')return calis(git(s.git[0],{page:s.git[1],title:s.git[2]}));
}

/* ── zamanlama ── */
function bak(){
  if(!user().uid)return kap&&(kap.hidden=true);
  yukle();dinle();gunHazir();const k=kapsayici();
  /* Pencere açılırsa balon çekilir, kapanınca konu yeniden söylenebilir. */
  if(acik||panelAcik){if(!musait()){const a=acik;kucul();if(a)Y.son=0}return}
  if(!k.classList.contains('is-yanit'))konumla();
  if(k.classList.contains('is-yanit')||!musait()||!global.DashboardModule)return;
  ekHazirla();const c=ctx(),a=C.sec(C.adaylar(c),{derste:derste(c),anaSayfa:anaSayfa(),sonGosterim:Y.son,bugunSayi:Y.n,haftaKesif:Y.kesif,now:c.now});
  if(a)soyle(a);
}
function bakIste(sure=600){clearTimeout(istek);istek=setTimeout(()=>{try{bak()}catch(e){uyari(e)}},sure)}
let saatlik=0;
/* Ana sayfa verisi hazır olunca dashboard.js çağırır. */
function basla(){if(!saatlik)saatlik=setInterval(()=>bakIste(0),30000);bakIste(1500)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&saatlik)bakIste(1200)});
global.addEventListener('koruk:shell-route',e=>{
  const v=e.detail?.view;gorunum=v||null;if(!user().uid)return;yukle();const t=v?.kind==='route'?global.AppNav?.findTool?.(v.name,v.page):null;
  if(t&&!S.acilan.includes(t.id)){S.acilan=[...S.acilan,t.id];yaz()}
  if(panelAcik)kucul();kap?.classList.remove('is-kenarda');if(kap&&!acik)kap.hidden=true; /* yeni sayfa çizilince konumla() yeniden gösterir */if(saatlik)bakIste(900);else setTimeout(()=>{if(!saatlik&&!acik&&!panelAcik)konumla()},900);
});
/* Aşağı kaydırırken içeriğin önünden çekilir, yukarı kaydırınca döner. */
let sonKonum=new WeakMap();
document.addEventListener('scroll',e=>{
  if(!kap||kap.hidden||acik||panelAcik||!kap.classList.contains('is-sayfa'))return;const h=e.target===document?document.scrollingElement:e.target;if(!h||kap.contains(h)||h.scrollHeight-h.clientHeight<80)return;
  const y=h.scrollTop,f=y-(sonKonum.get(h)??0);if(Math.abs(f)<12)return;sonKonum.set(h,y);kap.classList.toggle('is-kenarda',f>0&&y>60);
},{capture:true,passive:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(acik||panelAcik))kucul()});
/* Ayarlar > Okul asistanı */
const konular=()=>{yukle();return C.KONULAR.filter(([id])=>id!=='idare'||rol()==='idareci').map(([id,ad,alt])=>({id,ad,alt,acik:!S.kapali.includes(id)}))};
function konuAyarla(id,ac){yukle();S.kapali=ac?S.kapali.filter(x=>x!==id):[...new Set([...S.kapali,id])];S.kt=Date.now();yaz();if(!ac&&acik?.konu===id)kucul();else if(id==='sayfa'&&kap&&!acik&&!panelAcik)konumla()}
global.OkulAsistani={basla,bak,sor,panel,kucul,konular,konuAyarla,geri(){if(!acik&&!panelAcik)return false;kucul();return true}};
})(window);
