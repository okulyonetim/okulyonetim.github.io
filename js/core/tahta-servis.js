/* Koruk Asistan — Tahtaya Gönder servisi (telefon tarafı)
 * Ders kaydı oy_tahta/{kod}: {sahipUid, acilis, ogeler:[{id,tur,ad,url,yol,boyut}], acik, komut:{n,t,v}, sinif:{ad,liste}, imza:{x,y}, tahta:{a,s,t,p,k,b}}.
 * Çizim, yakınlaştırma ve sayfa komutları bağlantı varsa tahta/ortak.js'teki canlı kanaldan gider; imza o kanalın açık anahtarıdır.
 * Anlık olması gerektiği için cihaz kuyruğu yerine doğrudan Firestore'a yazılır; ders bitince kayıt ve gönderilen dosyalar silinir.
 * Dökümanlar'dan açılan belgelerde "yol" yazılmaz: ders bitince silinmez. */
(function(global){
'use strict';
if(global.TahtaServis)return;
const OMUR=12*60*60*1000,KOD=/^[A-Z2-9]{6}$/;
const uid=()=>global.auth?.currentUser?.uid||'';
const kol=()=>{if(!global.db||!uid())throw new Error('Tahtaya göndermek için internet ve oturum gerekir.');return global.db.collection('oy_tahta')};
/* Kodda 0, 1, I, L, O yoktur; küçük harf, boşluk ve Türkçe klavyenin İ harfi düzeltilir. */
const temizKod=v=>String(v||'').replace(/i/g,'I').toUpperCase().replace(/İ/g,'I').replace(/[^A-Z0-9]/g,'').slice(0,6);
const koddan=v=>{const s=String(v||''),m=/[?&](?:tahta=)?([A-Za-z2-9]{6})(?:$|[&#])/.exec(s);return m?m[1].toUpperCase():KOD.test(temizKod(s))&&!/[:/]/.test(s)?temizKod(s):''};
async function dosyaSil(yol){try{await(global.firebaseStorageHazirla?.()||global.storage).ref().child(yol).delete()}catch(e){console.warn('[Tahta/dosya sil]',e?.message||e)}}
async function kapat(kod,ogeler=[]){for(const o of ogeler)if(o.yol)await dosyaSil(o.yol);await kol().doc(kod).delete()}
/* Kendi eski dersleri: süresi geçenler dosyalarıyla silinir; süren ders varsa kodu döner. */
async function surenDers(){const s=await kol().where('sahipUid','==',uid()).get();let son=null;for(const d of s.docs){const v=d.data(),t=Date.parse(v.acilis)||0;if(Date.now()-t>OMUR||v.tahta?.b)await kapat(d.id,v.ogeler||[]).catch(()=>{});else if(!son||t>son.t)son={kod:d.id,t}}return son?.kod||''}
async function baglan(kod){
 if(!KOD.test(kod))throw new Error('Kod 6 harf ve rakamdan oluşur. Tahtadaki kodu kontrol edin.');
 const r=kol().doc(kod),s=await r.get({source:'server'});
 if(s.exists){if(s.data().sahipUid!==uid())throw new Error('Bu tahtaya başka bir öğretmen bağlı.');return}
 await r.set({sahipUid:uid(),acilis:new Date().toISOString(),ogeler:[],acik:'',komut:{n:0,t:''}})
}
const dinle=(kod,cb,hata)=>kol().doc(kod).onSnapshot(s=>cb(s.exists?s.data():null),e=>hata?.(e));
const yaz=(kod,v)=>kol().doc(kod).update(v);
const guvenliAd=v=>String(v||'dosya').replace(/[^\w.-]+/g,'_').slice(-80);
/* Dosyayı Supabase'e yükler: {url, yol} */
async function yukle(dosya,ilerle){
 const izin=await global.DepolamaSinirService?.yuklemeIzniVarMi?.('dokuman',dosya.size);if(izin&&!izin.izinVar)throw new Error(izin.mesaj||'Depolama sınırına ulaşıldı.');
 const yol=`dokumanlar/${uid()}/tahta/${Date.now()}_${guvenliAd(dosya.name)}`,g=(global.firebaseStorageHazirla?.()||global.storage).ref().child(yol).put(dosya,{contentType:dosya.type});
 await new Promise((ok,no)=>g.on('state_changed',s=>ilerle?.(Math.round(s.bytesTransferred/s.totalBytes*100)),no,ok));
 return{url:await g.snapshot.ref.getDownloadURL(),yol}
}
const belgeAdresi=async d=>{if(d.storagePath)try{return await(global.firebaseStorageHazirla?.()||global.storage).ref().child(d.storagePath).getDownloadURL()}catch(_){}return d.dosyaUrl||d.url||''};
global.TahtaServis={temizKod,koddan,surenDers,baglan,dinle,yaz,yukle,kapat,dosyaSil,belgeAdresi};
})(window);
