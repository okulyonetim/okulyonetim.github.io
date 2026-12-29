/* Koruk Asistan — Görünüm teması (Canlı, Klasik …)
 * Açık/koyu ayarından (data-theme, ShellUI) bağımsızdır: tema html[data-tema] ile seçilir, stilleri css/tema-<id>.css dosyasındadır.
 * Etkin tema: kişinin kendi seçimi → okulun varsayılanı (AppConfig.temaVarsayilan, yönetici belirler) → 'canli'.
 * Kişisel seçim cihazda ve hesabın tercih belgesinde (KaPrefs → oy_kullaniciTercihleri/{uid}) tutulur; başka cihazda hemen görünür. */
(function(global){
'use strict';
if(global.Gorunum)return;
const TEMALAR=Object.freeze([
 {id:'canli',ad:'Canlı',aciklama:'Okul çizimi, renkli düğmeler, lacivert menü'},
 {id:'klasik',ad:'Klasik',aciklama:'Alışılmış altın sarısı görünüm'}
]);
const TEMEL='canli',ETKIN='ka-tema-etkin',UZAK='gorunumTema',UZAK_T='gorunumTemaT';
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
 kok.setAttribute('data-tema',id);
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
function uzakGeldi(x){
 if(!x)return;
 const y=kayit(),t=Number(x[UZAK_T])||0;
 if(t>y.t){yaz(anahtar(),JSON.stringify({id:gecerli(x[UZAK])?x[UZAK]:'',t}));uygula()}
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
global.Gorunum=Object.freeze({TEMALAR,TEMEL,secim,etkin,okulVarsayilani,sec,okulDegisebilir,okulIcinSec,uygula,uzakGeldi});
})(window);
