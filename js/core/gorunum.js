/* Koruk Asistan — Görünüm teması (Canlı, Klasik …)
 * Açık/koyu ayarından (data-theme, ShellUI) bağımsızdır: tema html[data-tema] ile seçilir, stilleri css/tema-<id>.css dosyasındadır.
 * Etkin tema: kişinin kendi seçimi → okulun varsayılanı (AppConfig.temaVarsayilan, yönetici belirler) → 'canli'.
 * Kişisel seçim her cihazda ayrıdır; yeni açılan cihaz son seçimle başlar. Kişi "her cihazda aynı tema"yı açarsa seçim hesap belgesiyle (KaPrefs → oy_kullaniciTercihleri/{uid}) bütün cihazlarda hemen değişir. */
(function(global){
'use strict';
if(global.Gorunum)return;
const TEMALAR=Object.freeze([
 {id:'canli',ad:'Canlı',aciklama:'Okul çizimi, renkli düğmeler, lacivert menü'},
 {id:'cam',ad:'Cam',aciklama:'Gökyüzü manzarası üstünde cam paneller, büyük saat'},
 {id:'zarif',ad:'Zarif',aciklama:'Beyaz zemin, zümrüt yeşili, ince çizgiler'},
 {id:'klasik',ad:'Klasik',aciklama:'Alışılmış altın sarısı görünüm'}
]);
const TEMEL='canli',ETKIN='ka-tema-etkin',UZAK='gorunumTema',UZAK_T='gorunumTemaT',UZAK_O='gorunumOrtak';
const gecerli=id=>TEMALAR.some(t=>t.id===id);
const user=()=>global.AppStore?.get?.('session.user')||global.AKTIF_KULLANICI||{};
const oku=k=>{try{return global.localStorage.getItem(k)}catch(_){return null}};
const yaz=(k,v)=>{try{global.localStorage.setItem(k,v)}catch(_){}};
const anahtar=()=>`ka-tema:${user().uid||'-'}`;
function kayit(){try{const o=JSON.parse(oku(anahtar())||'null');return o&&typeof o==='object'?{id:gecerli(o.id)?o.id:'',t:Number(o.t)||0}:{id:'',t:0}}catch(_){return{id:'',t:0}}}
const okulVarsayilani=()=>{const v=global.AppConfig?.get?.()?.temaVarsayilan;return gecerli(v)?v:TEMEL};
const secim=()=>kayit().id;
const etkin=()=>secim()||okulVarsayilani();
function uygula(){
 /* Oturum açılmadan ekrandaki son tema korunur; okul ayarı ve kişi seçimi oturumla gelir. */
 if(!user().uid)return;
 const id=etkin(),kok=global.document.documentElement;
 yaz(ETKIN,id);
 if(kok.getAttribute('data-tema')===id)return;
 kok.setAttribute('data-tema',id);kok.toggleAttribute('data-yeni',id!=='klasik');
 global.ShellUI?.applyTheme?.(kok.getAttribute('data-theme'),{persist:false});
 try{global.dispatchEvent(new CustomEvent('koruk:tema-changed',{detail:{tema:id}}))}catch(_){}
}
/* id boşsa kişisel seçim kalkar, okulun varsayılanı kullanılır. */
function sec(id){
 const o={id:gecerli(id)?id:'',t:Date.now()};
 yaz(anahtar(),JSON.stringify(o));uygula();
 global.KaPrefs?.remoteSet?.({[UZAK]:o.id,[UZAK_T]:o.t});
 return etkin();
}
const okulDegisebilir=()=>user().admin===true&&typeof global.AppConfig?.save==='function';
async function okulIcinSec(id){
 if(!okulDegisebilir())throw new Error('yetkisiz');
 await global.AppConfig.save({temaVarsayilan:gecerli(id)?id:TEMEL});
 uygula();
}
/* Her cihazda aynı tema: açılınca bu cihazın teması diğerlerine de geçer. */
const ortakAnahtar=()=>`ka-tema-ortak:${user().uid||'-'}`;
const ortak=()=>oku(ortakAnahtar())==='1';
function ortakSec(acik){
 yaz(ortakAnahtar(),acik?'1':'0');
 const o={id:etkin(),t:Date.now()};if(acik)yaz(anahtar(),JSON.stringify(o));
 return global.KaPrefs?.remoteSet?.(acik?{[UZAK_O]:true,[UZAK]:o.id,[UZAK_T]:o.t}:{[UZAK_O]:false});
}
function uzakGeldi(x){
 if(!x)return;
 yaz(ortakAnahtar(),x[UZAK_O]===true?'1':'0');
 const y=kayit(),t=Number(x[UZAK_T])||0;
 if(t>y.t&&(ortak()||!y.t)){yaz(anahtar(),JSON.stringify({id:gecerli(x[UZAK])?x[UZAK]:'',t}));uygula()}
 else if(y.t>t)global.KaPrefs?.remoteSet?.({[UZAK]:y.id,[UZAK_T]:y.t});
}
let dinlenen='';
function dinle(){
 const uid=user().uid;
 if(uid&&dinlenen!==uid&&global.KaPrefs?.remoteListen?.(uzakGeldi))dinlenen=uid;
 uygula();
}
for(const e of ['koruk:app-ready','koruk:auth-local-restored','koruk:app-config-changed'])global.addEventListener?.(e,dinle);
global.document?.addEventListener?.('DOMContentLoaded',()=>{
 global.AppStore?.subscribe?.('data.appConfig',uygula);
 global.AppStore?.subscribe?.('session.user',dinle);
},{once:true});
/* Telefonda durum çubuğu üst başlıkla aynı renktedir. Ana sayfada başlık gökyüzünün rengini alır; sahne geçilince temanın kendi rengine döner (css: [data-kaydi]). */
const kokEl=global.document?.documentElement;let bekliyor=0;
function ustRenk(){
 bekliyor=0;
 /* Sayfa kayınca saydam üst çubuk (Cam) opak zemin alır; yazılar altından görünmez. */
 kokEl.toggleAttribute('data-ust-kaydi',global.scrollY>6);
 if(!(global.innerWidth<1100))return;
 kokEl.toggleAttribute('data-kaydi',kokEl.hasAttribute('data-ana-sahne')&&global.scrollY>(global.document.querySelector('.ka-home>.kh-hero')?.offsetHeight||320)-40);
 const ust=global.document.querySelector('.ka-app-header'),meta=global.document.querySelector('meta[data-ka-theme-color]');if(!ust||!meta)return;
 const c=global.getComputedStyle(ust).backgroundColor,m=c.match(/[\d.]+/g)||[];
 /* Saydam üst çubukta temanın verdiği renk kullanılır. */
 const renk=m.length>=3&&(m.length<4||Number(m[3])>.95)?c:global.getComputedStyle(kokEl).getPropertyValue('--ka-system-bar-bg').trim();
 if(renk&&meta.content!==renk)meta.content=renk;
}
const ustRenkIste=()=>{if(!bekliyor)bekliyor=global.requestAnimationFrame(ustRenk)};
if(kokEl&&global.MutationObserver){
 new global.MutationObserver(ustRenkIste).observe(kokEl,{attributes:true,attributeFilter:['data-theme','data-tema','data-kapak-ton','data-ana-sahne','data-hava','data-kaydi']});
 global.addEventListener('scroll',ustRenkIste,{passive:true});global.addEventListener('koruk:theme-changed',ustRenkIste);
}
global.Gorunum=Object.freeze({TEMALAR,TEMEL,secim,etkin,okulVarsayilani,sec,okulDegisebilir,okulIcinSec,ortak,ortakSec,uygula,uzakGeldi});
})(window);
