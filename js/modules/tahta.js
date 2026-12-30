/* Koruk Asistan — Tahtaya Gönder (telefon)
 * Akıllı tahtadaki okulyonetim.github.io/tahta sayfasına kod ya da karekodla bağlanır; fotoğraf, PDF, belge ve bağlantı gönderir, tahtayı kumanda eder.
 * Kayıt, dosya ve bağlantı işleri js/core/tahta-servis.js'tedir. Tahta sayfası: tahta/tahta.js. Görünüm: css/design-system-base.css (.ka-tht-*). */
(function(global){
'use strict';
if(global.TahtaModule)return;
const S=()=>global.TahtaServis,esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rows=t=>{const v=global.AppStore?.data?.(t);return Array.isArray(v)?v:[]};
const ikon=(a,b=22)=>global.AppNav?.icon?.(a,b)||'',bildir=m=>global.toast?.(m),bul=s=>kok?.querySelector(s);
const MB=1048576,EN_COK=20*MB,ADET=40;
const TUR={pdf:'PDF',foto:'Fotoğraf',baglanti:'Bağlantı',dosya:'Tahtada indirilip açılır'};
let kok=null,kod='',kayit=null,ekran='gonder',bekler=false,cevapYok=false,yukleme='',birak=null,cevapSaat=null,sureBitis=0,sureSaat=null,kamera=null,mesgul=false,hazir=false;

const uzanti=a=>(/\.([a-z0-9]+)$/i.exec(String(a||''))||[])[1]?.toLowerCase()||'';
function turu(ad,mime=''){const u=uzanti(ad);if(mime==='application/pdf'||u==='pdf')return'pdf';if(/^image\/(jpeg|png|webp|gif|bmp|heic|heif)/.test(mime)||['jpg','jpeg','png','webp','gif','bmp'].includes(u))return'foto';if(['doc','docx','xls','xlsx','ppt','pptx','odt','ods','odp'].includes(u))return'dosya';return''}
/* Fotoğraf tahtaya yetecek boyuta küçültülür: hem hızlı açılır hem indirme hakkını korur. */
async function kucult(f){try{const b=await createImageBitmap(f,{imageOrientation:'from-image'}),k=Math.min(1,1920/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);const o=await new Promise(r=>c.toBlob(r,'image/jpeg',.82));return o&&(k<1||o.size<f.size)?new File([o],String(f.name||'foto').replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'}):f}catch(_){return f}}
const bagliMi=()=>!!kayit?.tahta,acikOge=()=>(kayit?.ogeler||[]).find(o=>o.id===kayit.acik);
const boyut=n=>n>MB?`${(n/MB).toLocaleString('tr-TR',{maximumFractionDigits:1})} MB`:n?`${Math.max(1,Math.round(n/1024))} KB`:'';

/* ── bağlanma ── */
async function baglan(k){
 k=S().koddan(k)||S().temizKod(k);if(mesgul)return;if(k.length!==6)return bildir('Tahtadaki 6 haneli kodu yazın.');
 mesgul=true;ciz();try{await S().baglan(k);izle(k)}catch(e){bildir(e?.code==='unavailable'?'İnternet bağlantısı yok.':e?.code==='permission-denied'?'Bu tahtaya bağlanılamadı.':e.message)}finally{mesgul=false;ciz()}
}
function izle(k){
 birak?.();kod=k;kayit=null;cevapYok=false;ekran='gonder';clearTimeout(cevapSaat);cevapSaat=setTimeout(()=>{if(!bagliMi()){cevapYok=true;ciz()}},9000);
 birak=S().dinle(k,v=>{if(!kok||kod!==k)return;if(!v){sifirla();bildir('Ders kapatıldı.');return}if(v.tahta?.b){const o=v.ogeler;sifirla();S().kapat(k,o).catch(()=>{});bildir('Ders tahtadan bitirildi, gönderilen dosyalar siliniyor.');return}const ilk=!kayit,once=kayit;kayit=v;if(v.tahta)cevapYok=false;
  const yalnizTahta=once&&once.tahta&&JSON.stringify({...once,tahta:0,komut:0})===JSON.stringify({...v,tahta:0,komut:0});if(ilk||!yalnizTahta)ciz();else guncelle()},e=>{console.warn('[Tahta]',e?.message||e);bildir('Tahtayla bağlantı kesildi. Sayfayı yeniden açın.')})
}
function sifirla(){birak?.();birak=null;clearTimeout(cevapSaat);clearInterval(sureSaat);kod='';kayit=null;yukleme='';sureBitis=0;cevapYok=false;ciz()}
async function bitir(){if(!global.confirm('Ders bitirilsin mi? Tahtaya gönderdiğiniz dosyalar silinir. Dökümanlar’daki belgeleriniz kalır.'))return;const k=kod,o=kayit?.ogeler||[];birak?.();birak=null;try{await S().kapat(k,o);sifirla();bildir('Ders bitti, gönderilen dosyalar silindi.')}catch(e){izle(k);bildir('Ders bitirilemedi. İnternet bağlantınızı kontrol edin.')}}
const yaz=v=>S().yaz(kod,v).catch(e=>{console.warn('[Tahta/yaz]',e?.message||e);bildir('Tahtaya iletilemedi. Bağlantınızı kontrol edin.')});
function komut(t,v){if(!kayit)return;const n=(kayit.komut?.n||0)+1;kayit={...kayit,komut:{n,t,v:v??null}};if(global.navigator?.vibrate)try{navigator.vibrate(12)}catch(_){}yaz({komut:kayit.komut})}

/* ── gönderme ── */
async function ekle(o){const l=kayit?.ogeler||[];if(l.length>=ADET){bildir(`Bir derste en çok ${ADET} dosya gönderilir. Önce listeden silin.`);return false}const oge={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),...o};kayit={...kayit,ogeler:[...l,oge],acik:oge.id};ciz();await yaz({ogeler:kayit.ogeler,acik:oge.id});return true}
async function dosyalar(l){
 l=[...l];if(!l.length||!kod)return;if(yukleme)return bildir('Önceki dosya gönderiliyor, bitmesini bekleyin.');
 for(let i=0;i<l.length;i++){
  let f=l[i];const t=turu(f.name,f.type);if(!t){bildir(/^video\//.test(f.type)?'Video dosyası gönderilemez. YouTube gibi bir bağlantı gönderebilirsiniz.':`${f.name} türü desteklenmiyor.`);continue}
  if((kayit?.ogeler||[]).length>=ADET){bildir(`Bir derste en çok ${ADET} dosya gönderilir.`);break}
  try{const ek=l.length>1?` (${i+1}/${l.length})`:'';yukleme=`Hazırlanıyor${ek}`;guncelle();if(t==='foto')f=await kucult(f);if(f.size>EN_COK){bildir(`${f.name} 20 MB’tan büyük olduğu için gönderilemedi.`);continue}
   const k=kod,y=await S().yukle(f,p=>{yukleme=`Gönderiliyor${ek} %${p}`;guncelle()});if(k!==kod){S().dosyaSil(y.yol);return}
   await ekle({tur:t,ad:t==='foto'&&/^(image|img[_-]?\d|\d+)/i.test(f.name)?`Fotoğraf ${new Date().toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})}`:String(f.name).slice(0,90),url:y.url,yol:y.yol,boyut:f.size})}
  catch(e){console.warn('[Tahta/gönder]',e?.message||e);bildir(`${l[i].name} gönderilemedi. ${e?.message||''}`.trim())}finally{yukleme='';guncelle()}
 }
}
const pencere=async o=>{if(!global.MuhatapSecici)await global.AppLoader?.loadScript?.('js/modules/muhatap-secici.js');global.MuhatapSecici.sahiplen('tahta');return global.MuhatapSecici.pencere(o)};
async function baglantiSor(){pencere({baslik:'Bağlantı gönder',govde:'<label class="ka-field"><span class="ka-field__label">İnternet adresi</span><input name="u" type="text" inputmode="url" autocapitalize="none" placeholder="https://" required autocomplete="off"></label><p class="ka-tht-not">YouTube videoları tahtada doğrudan açılır. Diğer sayfalar için tahtadaki düğmeye dokunulur.</p>',kaydet:'Tahtaya gönder',onay:fd=>{let u=String(fd.get('u')||'').trim();if(u&&!/^[a-z]+:/i.test(u))u='https://'+u;u=u.replace(/^http:/i,'https:');try{const a=new URL(u);if(a.protocol!=='https:'||!a.hostname.includes('.'))throw 0;ekle({tur:'baglanti',ad:a.hostname.replace(/^www\./,''),url:a.href.slice(0,1500)});return true}catch(_){bildir('Geçerli bir internet adresi yazın.');return false}}})}
async function dokumanSec(){
 try{if(!global.DocumentsModule)await global.AppLoader?.load?.('documents');await global.DocumentsModule?.prepareLocal?.()}catch(e){console.warn('[Tahta/döküman]',e?.message||e)}
 const m=new Map();[...rows('dokumanlar'),...rows('dokumanlarAcik'),...rows('dokumanlarBenim')].forEach(d=>{if(d?.id&&global.DokumanlarService?.gorunurMu?.(d)!==false&&(d.storagePath||d.dosyaUrl||d.url)&&turu(d.dosyaAdi||d.ad,d.dosyaTipi))m.set(d.id,d)});
 const l=[...m.values()].sort((a,b)=>String(b.yuklenmeTarihi||'').localeCompare(String(a.yuklenmeTarihi||'')));
 const ov=await pencere({baslik:'Dökümanlardan aç',odak:false,govde:l.length?`${l.length>6?'<input type="search" data-tht-ara placeholder="Belge ara" aria-label="Belge ara">':''}<div class="ka-tht-belgeler">${l.map(d=>`<button type="button" data-tht-belge="${esc(d.id)}" data-ad="${esc(`${d.ad||''} ${d.dosyaAdi||''} ${d.kategori||''}`.toLocaleLowerCase('tr'))}"><strong>${esc(d.ad||d.dosyaAdi)}</strong><small>${esc([TUR[turu(d.dosyaAdi||d.ad,d.dosyaTipi)],d.kategori].filter(Boolean).join(', '))}</small></button>`).join('')}</div>`:'<p class="ka-tht-not">Dökümanlar’da tahtada açılabilecek belge yok. PDF, fotoğraf, Word, Excel ve PowerPoint belgeleri burada görünür.</p>'});
 ov.querySelector('[data-tht-ara]')?.addEventListener('input',e=>{const q=e.target.value.toLocaleLowerCase('tr').trim();ov.querySelectorAll('[data-tht-belge]').forEach(b=>{b.hidden=!!q&&!b.dataset.ad.includes(q)})});
 ov.addEventListener('click',async e=>{const b=e.target.closest('[data-tht-belge]');if(!b)return;const d=m.get(b.dataset.thtBelge);global.MuhatapSecici.kapat('tahta');const u=await S().belgeAdresi(d);if(!/^https:/i.test(u))return bildir('Bu belgenin dosyasına ulaşılamadı.');ekle({tur:turu(d.dosyaAdi||d.ad,d.dosyaTipi),ad:String(d.ad||d.dosyaAdi).slice(0,90),url:u,boyut:Number(d.dosyaBoyutu)||0,belge:true})})
}
async function ogeSil(id){const o=(kayit?.ogeler||[]).find(x=>x.id===id);if(!o||!global.confirm(`${o.ad} tahtadan ve bu dersten silinsin mi?`))return;kayit={...kayit,ogeler:kayit.ogeler.filter(x=>x.id!==id),acik:kayit.acik===id?'':kayit.acik};ciz();await yaz({ogeler:kayit.ogeler,acik:kayit.acik});if(o.yol)S().dosyaSil(o.yol)}

/* ── sınıf ve süre ── */
/* Tahtada öğrencinin adı ve soyadının ilk harfi görünür. */
const kisaAd=v=>{const p=String(v||'').trim().split(/\s+/);return p.length>1?`${p.slice(0,-1).join(' ')} ${p[p.length-1][0].toLocaleUpperCase('tr')}.`:p[0]||''};
async function sinifSec(){
 const say=id=>rows('veliler').filter(v=>v.sinifId===id&&v.aktif!==false).length,u=global.AppStore?.get?.('session.user')||{},ben=u.bagliOgretmenId||u.ogretmenId,benim=new Set(rows('dersProgrami').filter(d=>ben&&d.ogretmenId===ben).map(d=>String(d.sinif||'')));
 const l=rows('siniflar').filter(s=>say(s.id)).sort((a,b)=>(benim.has(b.ad)-benim.has(a.ad))||String(a.ad).localeCompare(String(b.ad),'tr',{numeric:true}));
 const ov=await pencere({baslik:'Hangi sınıftan seçilsin?',odak:false,govde:l.length?`<div class="ka-tht-siniflar">${l.map(s=>`<button type="button" class="ka-btn ka-btn--secondary" data-tht-sinif="${esc(s.id)}">${esc(s.ad)}</button>`).join('')}</div><p class="ka-tht-not">Tahtada yalnız öğrencinin adı ve soyadının ilk harfi görünür.</p>`:'<p class="ka-tht-not">Öğrencisi kayıtlı sınıf bulunamadı.</p>'});
 ov.addEventListener('click',e=>{const b=e.target.closest('[data-tht-sinif]');if(!b)return;const s=rows('siniflar').find(x=>x.id===b.dataset.thtSinif);global.MuhatapSecici.kapat('tahta');const liste=rows('veliler').filter(v=>v.sinifId===s.id&&v.aktif!==false).map(v=>kisaAd(v.ogrenciAdi||v.adSoyad||[v.ad,v.soyad].filter(Boolean).join(' '))).filter(Boolean).slice(0,60);yaz({sinif:{ad:s.ad,liste}}).then(()=>setTimeout(()=>komut('kura'),350))})
}
async function sureSec(){const ov=await pencere({baslik:'Süre başlat',odak:false,govde:`<div class="ka-tht-siniflar">${[1,2,3,5,10,15,20,30,40].map(d=>`<button type="button" class="ka-btn ka-btn--secondary" data-tht-sn="${d*60}">${d} dakika</button>`).join('')}</div>`});ov.addEventListener('click',e=>{const b=e.target.closest('[data-tht-sn]');if(!b)return;global.MuhatapSecici.kapat('tahta');sure(Number(b.dataset.thtSn))})}
function sure(sn){komut('sure',sn);sureBitis=sn?Date.now()+sn*1000:0;clearInterval(sureSaat);if(sn)sureSaat=setInterval(()=>{if(Date.now()>=sureBitis){sureBitis=0;clearInterval(sureSaat)}guncelle()},500);guncelle()}

/* ── karekod okuma ── */
async function karekod(){
 if(!navigator.mediaDevices?.getUserMedia)return bildir('Bu cihazda kamera açılamadı. Kodu elle yazın.');
 try{if(!global.jsQR)await global.AppLoader?.loadScript?.('assets/vendor/karekod/jsQR.min.js');const akis=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280}}});
  const ov=document.createElement('div');ov.className='ka-tht-kamera';ov.innerHTML='<video playsinline muted autoplay></video><div><p>Tahtadaki karekodu gösterin</p><button type="button" class="ka-btn">Kapat</button></div>';document.body.appendChild(ov);
  const v=ov.querySelector('video'),c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});v.srcObject=akis;let is=true;const kapat=()=>{is=false;akis.getTracks().forEach(t=>t.stop());ov.remove();kamera=null};kamera=kapat;ov.querySelector('button').onclick=kapat;await v.play().catch(()=>{});
  const tara=()=>{if(!is)return;if(v.videoWidth){const k=Math.min(1,640/v.videoWidth);c.width=v.videoWidth*k;c.height=v.videoHeight*k;x.drawImage(v,0,0,c.width,c.height);const r=global.jsQR(x.getImageData(0,0,c.width,c.height).data,c.width,c.height,{inversionAttempts:'dontInvert'}),q=r&&S().koddan(r.data);if(q){kapat();baglan(q);return}}setTimeout(tara,140)};tara()
 }catch(e){kamera?.();bildir(e?.name==='NotAllowedError'?'Kamera izni verilmedi. Kodu elle yazabilirsiniz.':'Kamera açılamadı. Kodu elle yazın.')}
}

/* ── ekran ── */
const baslikHtml='<header class="ka-page-head"><div><h2>Tahtaya Gönder</h2><p>Telefondaki fotoğrafı, PDF’i ya da bağlantıyı akıllı tahtada açın, telefondan kumanda edin.</p></div></header>';
const girisHtml=()=>`<article class="ka-card"><form class="ka-card__body ka-tht-giris" data-tht-form><label class="ka-field"><span class="ka-field__label">Tahtadaki kod</span><input name="kod" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7M 4PX" ${mesgul?'disabled':''}></label><button type="submit" class="ka-btn"${mesgul?' disabled':''}>${mesgul?'Bağlanıyor…':'Tahtaya bağlan'}</button><button type="button" class="ka-btn ka-btn--secondary" data-tht="karekod">Karekodu okut</button></form></article>
<article class="ka-card"><div class="ka-card__body ka-tht-adim"><h3>Tahtada ne yapılacak?</h3><ol><li>Tahtada Chrome ya da Edge’i açın.</li><li>Adres satırına <b>okulyonetim.github.io/tahta</b> yazın.</li><li>Çıkan kodu yukarıya yazın ya da karekodu okutun.</li></ol><p class="ka-tht-not">Tahtaya program kurulmaz, giriş yapılmaz. Gönderdiğiniz dosyalar dersi bitirince silinir.</p></div></article>`;
const durumYazi=()=>bagliMi()?'Tahtaya bağlı':cevapYok?'Tahta yanıt vermiyor':'Tahta bekleniyor…';
const ustHtml=()=>`<article class="ka-card"><div class="ka-card__body ka-tht-ust${bagliMi()?' is-bagli':cevapYok?' is-hata':''}"><span><b data-tht-durum>${durumYazi()}</b><small>Kod ${esc(kod.slice(0,3)+' '+kod.slice(3))}</small></span><button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-tht="bitir">Dersi bitir</button></div>${cevapYok?'<p class="ka-tht-not ka-tht-uyari">Kod doğru mu, tahtadaki sayfa açık mı kontrol edin. Yanlışsa “Dersi bitir” deyip kodu yeniden yazın.</p>':''}</article>
<div class="ka-tabs" role="tablist">${[['gonder','Gönder'],['kumanda','Kumanda']].map(([k,a])=>`<button type="button" role="tab" aria-selected="${ekran===k}" class="ka-btn ${ekran===k?'':'ka-btn--secondary'}" data-tht-ekran="${k}">${a}</button>`).join('')}</div>`;
const SVG={foto:'<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.500"/>',galeri:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 17 5-5 4 4 3-3 6 5"/>',dosya:'<path d="M6 2h8l5 5v15H6zM14 2v5h5M9 13h7M9 17h7"/>',dokuman:'<path d="M3 6h7l2 2h9v11H3z"/>',baglanti:'<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>'};
const svg=k=>`<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[k].replace(/\.500/g,'.5')}</svg>`;
function gonderHtml(){const l=(kayit?.ogeler||[]).slice().reverse();return `<div class="ka-tht-kaynak"><label>${svg('foto')}<span>Fotoğraf çek</span><input type="file" accept="image/*" capture="environment" data-tht-dosya></label><label>${svg('galeri')}<span>Galeri</span><input type="file" accept="image/*" multiple data-tht-dosya></label><label>${svg('dosya')}<span>PDF veya dosya</span><input type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,application/pdf,image/*" data-tht-dosya></label><button type="button" data-tht="dokuman">${svg('dokuman')}<span>Dökümanlar</span></button><button type="button" data-tht="baglanti">${svg('baglanti')}<span>Bağlantı</span></button></div>
<p class="ka-tht-yukleme" data-tht-yukleme role="status" hidden></p>
<article class="ka-card"><div class="ka-card__body"><h3>Bu derste gönderilenler</h3>${l.length?`<div class="ka-tht-liste">${l.map(o=>`<div class="ka-tht-oge${o.id===kayit.acik?' is-acik':''}"><button type="button" data-tht-goster="${esc(o.id)}"><strong>${esc(o.ad)}</strong><small>${esc([TUR[o.tur],boyut(o.boyut)].filter(Boolean).join(', '))}</small></button><b>${o.id===kayit.acik?'Tahtada':''}</b><button type="button" class="ka-tht-sil" data-tht-sil="${esc(o.id)}" aria-label="${esc(o.ad)} sil">${ikon('x',18)}</button></div>`).join('')}</div>`:'<p class="ka-tht-not">Henüz bir şey göndermediniz. Göndereceğiniz dosya tahtada hemen açılır.</p>'}</div></article>`}
const ok=y=>`<svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${y}"/></svg>`.replace('2.600','2.6');
function kumandaHtml(){const o=acikOge();return `<article class="ka-card"><div class="ka-card__body ka-tht-acik"><strong>${esc(o?.ad||'Tahtada açık dosya yok')}</strong><b data-tht-sayfa></b></div></article>
<div class="ka-tht-oklar"><button type="button" data-tht-k="geri" aria-label="Önceki sayfa">${ok('m15 5-7 7 7 7')}</button><button type="button" data-tht-k="ileri" aria-label="Sonraki sayfa">${ok('m9 5 7 7-7 7')}</button></div>
<div class="ka-tht-tuslar">${[['bas','İlk sayfa'],['son','Son sayfa'],['dondur','Döndür'],['yakin','Yakınlaştır'],['uzak','Uzaklaştır'],['temizle','Yazıları sil']].map(([k,a])=>`<button type="button" class="ka-btn ka-btn--secondary" data-tht-k="${k}">${a}</button>`).join('')}<button type="button" class="ka-btn ka-btn--secondary" data-tht="perde" aria-pressed="false">Perde</button><button type="button" class="ka-btn ka-btn--secondary" data-tht="sure">Süre</button><button type="button" class="ka-btn ka-btn--secondary" data-tht="sinif">Sınıf seç</button></div>
<button type="button" class="ka-btn ka-btn--block" data-tht="kura">Öğrenci seç</button><p class="ka-tht-secilen" data-tht-secilen hidden></p>`}
/* Tahtadan gelen küçük değişikliklerde yalnız ilgili yazılar yenilenir; basılı düğme ve kaydırma bozulmaz. */
function guncelle(){
 const t=kayit?.tahta||{},y=bul('[data-tht-yukleme]'),s=bul('[data-tht-sayfa]'),p=bul('[data-tht=perde]'),k=bul('[data-tht-secilen]'),z=bul('[data-tht=sure]'),u=bul('[data-tht=kura]'),d=bul('[data-tht-durum]');
 if(d)d.textContent=durumYazi();if(y){y.hidden=!yukleme;y.textContent=yukleme}
 if(s)s.textContent=t.a&&t.a===kayit.acik&&t.t?`${t.s} / ${t.t}`:'';if(p){p.setAttribute('aria-pressed',String(!!t.p));p.textContent=t.p?'Perdeyi aç':'Perde'}
 if(k){k.hidden=!t.k;k.textContent=t.k?`Tahtada: ${t.k}`:''}if(u)u.textContent=kayit?.sinif?.ad?`${kayit.sinif.ad} sınıfından öğrenci seç`:'Öğrenci seç';
 if(z){const n=Math.max(0,Math.ceil((sureBitis-Date.now())/1000));z.textContent=sureBitis&&n?`Durdur ${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`:'Süre'}
}
function ciz(){if(!kok)return;const v=bul('[name=kod]')?.value||'';kok.innerHTML=`<section class="ka-stack ka-tht" data-tahta>${baslikHtml}${!hazir?'<article class="ka-card"><div class="ka-card__body"><p class="ka-tht-not">Hazırlanıyor…</p></div></article>':kod?ustHtml()+(kayit?(ekran==='gonder'?gonderHtml():kumandaHtml()):''):girisHtml()}</section>`;const i=bul('[name=kod]');if(i&&v)i.value=v;guncelle()}
function tikla(e){
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.thtEkran){ekran=d.thtEkran;ciz()}else if(d.thtK)komut(d.thtK);
 else if(d.thtGoster){if(kayit.acik!==d.thtGoster)yaz({acik:d.thtGoster});ekran='kumanda';kayit={...kayit,acik:d.thtGoster};ciz()}
 else if(d.thtSil)ogeSil(d.thtSil);
 else if(d.tht==='karekod')karekod();else if(d.tht==='bitir')bitir();else if(d.tht==='baglanti')baglantiSor();else if(d.tht==='dokuman')dokumanSec();
 else if(d.tht==='perde')komut('perde',!kayit?.tahta?.p);else if(d.tht==='sure')sureBitis?sure(0):sureSec();else if(d.tht==='sinif')sinifSec();
 else if(d.tht==='kura')kayit?.sinif?.liste?.length?komut('kura'):sinifSec()
}
async function hazirla(){const SE=global.SyncEngine;if(!SE||!global.COL)return;try{const l=['siniflar','veliler','dersProgrami'].filter(k=>global.COL[k]);l.forEach(k=>SE.register(k,global.COL[k]));await SE.localHydrate(l)}catch(e){console.warn('[Tahta]',e?.message||e)}}
async function open(target=document.getElementById('v2ModuleRoot')){
 if(!target)return false;unmount();kok=document.createElement('div');target.replaceChildren(kok);const benim=kok;hazir=false;
 kok.addEventListener('click',tikla);kok.addEventListener('submit',e=>{e.preventDefault();baglan(new FormData(e.target).get('kod'))});
 kok.addEventListener('change',e=>{if(e.target.matches('[data-tht-dosya]')){const l=[...e.target.files];e.target.value='';dosyalar(l)}});ciz();
 const gelen=S().koddan(/[?&]tahta=/.test(global.location.search)?global.location.search:'');if(gelen)try{global.history.replaceState(global.history.state,'',global.location.pathname+global.location.hash)}catch(_){}
 hazirla();let suren='';if(!gelen)try{suren=await S().surenDers()}catch(e){console.warn('[Tahta]',e?.message||e)}
 if(kok!==benim)return false;hazir=true;if(suren)izle(suren);ciz();if(gelen)baglan(gelen);return true
}
function unmount(){global.MuhatapSecici?.kapat?.('tahta');kamera?.();birak?.();birak=null;clearTimeout(cevapSaat);clearInterval(sureSaat);kod='';kayit=null;sureBitis=0;yukleme='';kok=null}
global.TahtaModule={open,unmount,render:ciz};
global.TahtaCekirdek={turu,kisaAd};
})(window);
