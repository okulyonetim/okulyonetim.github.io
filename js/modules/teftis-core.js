/* Koruk Asistan — Teftişe Hazırlık çekirdeği: madde süzme, kayıt kimliği, ilerleme (DOM kullanmaz). */
(function(global){
'use strict';
const KADEMELER={ilkokul:'İlkokul',ortaokul:'Ortaokul'};
const SECENEKLER=[['servis','Okul servisi'],['tasima','Taşımalı eğitim'],['kantin','Kantin / yemekhane'],['cocukkulubu','Çocuk kulübü'],['pansiyon','Pansiyon']];
const maddeler=(veri,kademe,secim={})=>(veri?.maddeler||[]).filter(m=>(!m.k||m.k===kademe)&&(!m.o||secim[m.o]===true));
/* Belgeler yönetime özel oy_idariBilgiler koleksiyonunda, teftis- önekiyle durur. */
const kimlik=(yil,kademe,id)=>`teftis-${yil}_${kademe}_${id}`;
const AYAR='ayar';
/* Kayıtları bu yıl ve kademeye göre madde kimliğiyle eşler. */
function kayitlar(satirlar,yil,kademe){
 const on=kimlik(yil,kademe,''),m={};
 for(const x of satirlar||[])if(String(x.id||'').startsWith(on))m[String(x.id).slice(on.length)]=x;
 return m;
}
function ozet(liste,kayit){const hazir=liste.filter(m=>kayit[m.id]?.hazir===true).length;return{toplam:liste.length,hazir,yuzde:liste.length?Math.round(hazir*100/liste.length):0}}
/* Bölümler madde sırasıyla; maddesi kalmayan bölüm atlanır. */
const bolumlu=(veri,liste)=>(veri?.bolumler||[]).map(([id,ad])=>({id,ad,liste:liste.filter(m=>m.b===id)})).filter(b=>b.liste.length).map((b,i)=>({...b,no:i+1}));
const api={KADEMELER,SECENEKLER,AYAR,maddeler,kimlik,kayitlar,ozet,bolumlu};
global.TeftisCore=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
