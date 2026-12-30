/* Koruk Asistan — Tahta sayfası
 * Giriş istemez: ekranda 6 haneli kod ve karekod durur, telefondaki Koruk Asistan bu koda bağlanır (oy_tahta/{kod}, js/core/tahta-servis.js).
 * Kayıtta yalnız "ne açık, hangi komut geldi" bilgisi vardır; dosyalar Supabase'den doğrudan indirilir. Tahta kayda yalnız "tahta" alanını yazar.
 * Kod 31 harf/rakamdan üretilir (yaklaşık 887 milyon olasılık); ders bitince kayıt ve dosyalar silinir. */
(function(){
'use strict';
var ALFABE='23456789ABCDEFGHJKMNPQRSTUVWXYZ',$=function(id){return document.getElementById(id)};
var parametre=(location.search.slice(1).split('&')[0]||'').toUpperCase(),telefonda=/^[A-Z2-9]{6}$/.test(parametre);
var kod='',ref=null,birak=null,kayit=null,bagli=false,sonKomut=null,acik=null,belge=null,cizimNo=0,yakin=1,don=0,arac='el',renk='#d3283f',yazilar={},dosyalar={},yazSaat=null,sonYazilan='',sureBitis=0,sureSaat=null,kuraSaat=null,secilen=[],gorunen={};
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function guvenli(u){return /^https:\/\//i.test(String(u||''))?String(u):''}
function kodUret(){var a=new Uint8Array(24),s='';(window.crypto||window.msCrypto).getRandomValues(a);for(var i=0;i<a.length&&s.length<6;i++)if(a[i]<248)s+=ALFABE[a[i]%31];return s.length===6?s:kodUret()}
function durum(m,hata){$('durum').textContent=m;$('durum').className='durum'+(hata?' hata':'')}
function sakla(v){try{v?sessionStorage.setItem('tahta.kod',v):sessionStorage.removeItem('tahta.kod')}catch(_){}}
function sakli(){try{return sessionStorage.getItem('tahta.kod')||''}catch(_){return''}}

/* ── bağlantı ── */
function baslat(yeni){
 if(birak)birak();kod=!yeni&&/^[A-Z2-9]{6}$/.test(sakli())?sakli():kodUret();sakla(kod);
 $('kod').textContent=kod.slice(0,3)+' '+kod.slice(3);$('kodKucuk').textContent=kod.slice(0,3)+' '+kod.slice(3);
 var q=qrcode(0,'M');q.addData(location.origin+location.pathname+'?'+kod);q.make();$('karekod').innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true});
 kayit=null;bagli=false;sonKomut=null;acik=null;belge=null;yazilar={};dosyalar={};secilen=[];sonYazilan='';yakin=1;don=0;arac='el';sureKapat();$('kura').hidden=$('perde').hidden=$('panel').hidden=true;$('kagit').innerHTML='';araclar();
 $('ders').hidden=true;$('acilis').hidden=false;durum('Telefon bekleniyor');
 ref=firebase.firestore().collection('oy_tahta').doc(kod);birak=dinle()
}
function dinle(){return ref.onSnapshot({includeMetadataChanges:false},function(s){
  if(!s.exists){if(bagli){baslat(true);durum('Ders bitti. Yeni ders için yeni kodu kullanın')}return}
  if(!s.metadata.hasPendingWrites)islet(s.data())
 },function(e){console.warn('[Tahta]',e&&e.message);durum('Bağlantı kurulamadı, yeniden deneniyor',true);setTimeout(function(){if(birak)birak();birak=dinle()},5000)})}
function islet(d){
 kayit=d;var ilk=!bagli;
 if(ilk){bagli=true;$('acilis').hidden=true;$('ders').hidden=false;uyanik()}
 $('kuraDugme').hidden=!(d.sinif&&d.sinif.liste&&d.sinif.liste.length);
 var o=(d.ogeler||[]).filter(function(x){return x.id===d.acik})[0]||null;
 if(!o){if(acik||ilk){acik=null;belge=null;bosEkran()}}
 else if(!acik||acik.id!==o.id){var y=gorunen[o.id];ac(o,y?y.s:1)}
 var k=d.komut;if(sonKomut===null)sonKomut=k?k.n:0;else if(k&&k.n!==sonKomut){sonKomut=k.n;komut(k.t,k.v)}
 bildir()
}
/* Telefona durum: açık öğe, sayfa, toplam, perde, seçilen öğrenci. Yalnız değişince ve kısa beklemeyle yazılır. */
function bildir(){clearTimeout(yazSaat);yazSaat=setTimeout(function(){if(!bagli||!ref)return;var t={a:acik?acik.id:'',s:belge?belge.sayfa:0,t:belge?belge.toplam:0,p:!$('perde').hidden,k:$('kura').hidden?'':String($('kura').querySelector('strong').textContent).slice(0,60)},j=JSON.stringify(t);if(j===sonYazilan)return;sonYazilan=j;ref.update({tahta:t}).catch(function(){sonYazilan=''})},450)}

/* ── içerik ── */
function bosEkran(){$('kagit').innerHTML='<div class="bekle">'+(kayit&&(kayit.ogeler||[]).length?'Telefondan bir dosya seçin':'Bağlandı. Telefondan fotoğraf, PDF ya da bağlantı gönderin')+'</div>';sayfaYaz()}
function indir(o){var u=guvenli(o.url);if(!u)return Promise.reject(new Error('adres'));if(!dosyalar[o.id])dosyalar[o.id]=fetch(u).then(function(r){if(!r.ok)throw new Error('ağ '+r.status);return r.arrayBuffer()}).catch(function(e){delete dosyalar[o.id];throw e});return dosyalar[o.id]}
function ac(o,sayfa){
 acik=o;belge=null;yakin=1;don=0;var no=++cizimNo;$('panel').hidden=true;$('kagit').innerHTML='<div class="bekle">'+esc(o.ad||'Dosya')+' açılıyor…</div>';sayfaYaz();
 if(o.tur==='baglanti'){baglantiAc(o);return}
 if(o.tur==='dosya'){var u=guvenli(o.url);$('kagit').innerHTML='<div class="kart"><h2>'+esc(o.ad)+'</h2><p>Bu dosya tahtadaki programda açılır. İndirdikten sonra ekranın altındaki ya da İndirilenler’deki dosyaya dokunun.</p><a href="'+esc(u+(u.indexOf('?')<0?'?':'&')+'download='+encodeURIComponent(o.ad||'dosya'))+'" download>İndir ve aç</a></div>';return}
 indir(o).then(function(b){
  if(o.tur==='pdf'){pdfjsLib.GlobalWorkerOptions.workerSrc='../assets/vendor/pdf/pdf.worker.min.js';return pdfjsLib.getDocument({data:b.slice(0),standardFontDataUrl:'../assets/vendor/pdf/standard_fonts/'}).promise.then(function(p){return{pdf:p,toplam:p.numPages}})}
  return new Promise(function(ok,no){var i=new Image(),a=URL.createObjectURL(new Blob([b]));i.onload=function(){URL.revokeObjectURL(a);ok({resim:i,toplam:1})};i.onerror=function(){no(new Error('resim'))};i.src=a})
 }).then(function(x){if(no!==cizimNo)return;belge=x;belge.sayfa=Math.max(1,Math.min(x.toplam,sayfa||1));ciz()}).catch(function(e){console.warn('[Tahta/aç]',e&&e.message);if(no!==cizimNo)return;$('kagit').innerHTML='<div class="bekle">'+esc(o.ad||'Dosya')+' açılamadı. İnternet bağlantısını kontrol edin.<br><br><button type="button" data-is="yeniden">Yeniden dene</button></div>'})
}
function baglantiAc(o){
 var u=guvenli(o.url),m=/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(u),s=$('sahne');
 if(m){var g=Math.min(s.clientWidth-20,(s.clientHeight-20)*16/9);$('kagit').innerHTML='<iframe width="'+Math.round(g)+'" height="'+Math.round(g*9/16)+'" src="https://www.youtube-nocookie.com/embed/'+m[1]+'?rel=0" title="Video" allow="autoplay; fullscreen; encrypted-media" allowfullscreen></iframe>';return}
 $('kagit').innerHTML='<div class="kart"><h2>'+esc(o.ad&&o.ad!==u?o.ad:u.replace(/^https:\/\/(www\.)?/,'').split('/')[0])+'</h2><p>'+esc(u.slice(0,120))+'</p><a href="'+esc(u)+'" target="_blank" rel="noopener">Bağlantıyı aç</a></div>'
}
var anahtar=function(){return acik.id+':'+belge.sayfa+':'+don};
function ciz(){
 if(!belge)return;var no=++cizimNo,s=$('sahne'),dpr=Math.min(2,window.devicePixelRatio||1),k=$('kagit'),c=document.createElement('canvas'),x=c.getContext('2d');gorunen[acik.id]={s:belge.sayfa};
 function yerlestir(w,h){var o=Math.min((s.clientWidth-24)/w,(s.clientHeight-24)/h)*yakin,W=Math.round(w*o),H=Math.round(h*o),p=Math.min(dpr,4096/Math.max(W,H));c.width=Math.round(W*p);c.height=Math.round(H*p);c.style.width=W+'px';c.style.height=H+'px';return o*p}
 function goster(){if(no!==cizimNo)return;var ox=(s.scrollLeft+s.clientWidth/2)/Math.max(1,s.scrollWidth),oy=(s.scrollTop+s.clientHeight/2)/Math.max(1,s.scrollHeight),y=document.createElement('canvas');y.width=c.width;y.height=c.height;k.innerHTML='';k.appendChild(c);k.appendChild(y);yazBagla(y);yazCiz(y);if(yakin>1){s.scrollLeft=ox*s.scrollWidth-s.clientWidth/2;s.scrollTop=oy*s.scrollHeight-s.clientHeight/2}sayfaYaz();bildir()}
 if(belge.pdf)belge.pdf.getPage(belge.sayfa).then(function(p){if(no!==cizimNo)return;var d=(p.rotate+don)%360,v=p.getViewport({scale:1,rotation:d}),o=yerlestir(v.width,v.height);return p.render({canvasContext:x,viewport:p.getViewport({scale:o,rotation:d}),background:'#fff'}).promise.then(goster)}).catch(function(e){console.warn('[Tahta/sayfa]',e&&e.message)});
 else{var i=belge.resim,yan=don%180!==0,o=yerlestir(yan?i.naturalHeight:i.naturalWidth,yan?i.naturalWidth:i.naturalHeight);x.translate(c.width/2,c.height/2);x.rotate(don*Math.PI/180);x.drawImage(i,-i.naturalWidth*o/2,-i.naturalHeight*o/2,i.naturalWidth*o,i.naturalHeight*o);goster()}
}
function sayfaYaz(){$('sayfa').textContent=belge&&belge.toplam?belge.sayfa+' / '+belge.toplam:''}
function git(n){if(!belge)return;n=Math.max(1,Math.min(belge.toplam,n));if(n!==belge.sayfa){belge.sayfa=n;ciz()}}

/* ── kalem ── */
function yazCiz(y){var x=y.getContext('2d'),l=yazilar[anahtar()]||[];x.clearRect(0,0,y.width,y.height);x.lineCap=x.lineJoin='round';l.forEach(function(z){x.globalCompositeOperation=z.sil?'destination-out':'source-over';x.strokeStyle=z.renk||'#000';x.lineWidth=z.k*y.width;x.beginPath();z.n.forEach(function(p,i){i?x.lineTo(p[0]*y.width,p[1]*y.height):x.moveTo(p[0]*y.width,p[1]*y.height)});if(z.n.length===1)x.lineTo(z.n[0][0]*y.width+.1,z.n[0][1]*y.height);x.stroke()})}
function yazBagla(y){
 var z=null,bx=0,by=0;function yer(e){var r=y.getBoundingClientRect();return[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]}
 y.style.touchAction=arac==='el'?'pan-x pan-y':'none';
 y.addEventListener('pointerdown',function(e){bx=e.clientX;by=e.clientY;if(arac==='el')return;e.preventDefault();try{y.setPointerCapture(e.pointerId)}catch(_){}z={sil:arac==='silgi',renk:renk,k:(arac==='silgi'?.045:.0042)/yakin,n:[yer(e)]};var a=anahtar();(yazilar[a]=yazilar[a]||[]).push(z);yazCiz(y)});
 y.addEventListener('pointermove',function(e){if(!z)return;(e.getCoalescedEvents?e.getCoalescedEvents():[e]).forEach(function(q){z.n.push(yer(q))});yazCiz(y)});
 function birakti(e){if(!z&&arac==='el'&&yakin===1&&e.type==='pointerup'&&Math.abs(e.clientX-bx)>90&&Math.abs(e.clientY-by)<70&&belge)git(belge.sayfa+(e.clientX<bx?1:-1));z=null}
 y.addEventListener('pointerup',birakti);y.addEventListener('pointercancel',birakti)
}
function araclar(){document.querySelectorAll('[data-is="kalem"],[data-is="silgi"]').forEach(function(b){b.setAttribute('aria-pressed',String(b.getAttribute('data-is')===arac))});$('sahne').classList.toggle('yaziyor',arac!=='el');var y=$('kagit').querySelector('canvas+canvas');if(y)y.style.touchAction=arac==='el'?'pan-x pan-y':'none'}
function renkler(){$('panel').innerHTML=[['#d3283f','Kırmızı'],['#1f5fd6','Mavi'],['#117a44','Yeşil'],['#1b2145','Siyah']].map(function(r){return'<button type="button" data-renk="'+r[0]+'" style="background:'+r[0]+'" aria-label="'+r[1]+'" aria-pressed="'+(r[0]===renk)+'"></button>'}).join('');$('panel').hidden=false}

/* ── süre, öğrenci seçme ── */
function bip(){try{var A=window.AudioContext||window.webkitAudioContext,a=new A();[0,.35,.7].forEach(function(t){var o=a.createOscillator(),g=a.createGain();o.frequency.value=880;o.connect(g);g.connect(a.destination);g.gain.setValueAtTime(.25,a.currentTime+t);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+t+.3);o.start(a.currentTime+t);o.stop(a.currentTime+t+.3)})}catch(_){}}
function sureBaslat(sn){sn=Math.max(5,Math.min(7200,Number(sn)||0));sureBitis=performance.now()+sn*1000;$('sure').hidden=false;$('sure').classList.remove('bitti');clearInterval(sureSaat);var yaz=function(){var k=Math.max(0,Math.ceil((sureBitis-performance.now())/1000));$('sure').querySelector('b').textContent=('0'+Math.floor(k/60)).slice(-2)+':'+('0'+k%60).slice(-2);if(!k){clearInterval(sureSaat);$('sure').classList.add('bitti');bip()}};yaz();sureSaat=setInterval(yaz,250)}
function sureKapat(){clearInterval(sureSaat);$('sure').hidden=true}
function kura(){
 var l=kayit&&kayit.sinif&&kayit.sinif.liste||[];if(!l.length)return;var kalan=l.filter(function(a){return secilen.indexOf(a)<0});if(!kalan.length){secilen=[];kalan=l}
 var k=$('kura'),ad=k.querySelector('strong'),sec=kalan[Math.floor(Math.random()*kalan.length)],n=0;secilen.push(sec);k.querySelector('small').textContent=kayit.sinif.ad||'';k.hidden=false;clearInterval(kuraSaat);
 kuraSaat=setInterval(function(){if(++n>14){clearInterval(kuraSaat);ad.textContent=sec;bildir();return}ad.textContent=l[Math.floor(Math.random()*l.length)]},90)
}
function perde(v){$('perde').hidden=v===undefined?!$('perde').hidden:!v;bildir()}

/* ── komutlar: tahtadaki düğmeler ve telefon aynı yoldan geçer ── */
function komut(t,v){
 if(t==='ileri')git(belge?belge.sayfa+1:1);else if(t==='geri')git(belge?belge.sayfa-1:1);else if(t==='bas')git(1);else if(t==='son')git(belge?belge.toplam:1);
 else if(t==='yakin'||t==='uzak'){if(!belge)return;yakin=Math.max(1,Math.min(4,t==='yakin'?yakin*1.4:yakin/1.4));if(yakin<1.05)yakin=1;ciz()}
 else if(t==='dondur'){if(!belge)return;don=(don+90)%360;ciz()}
 else if(t==='temizle'){if(!belge)return;delete yazilar[anahtar()];ciz()}
 else if(t==='perde')perde(v);else if(t==='sure')v?sureBaslat(v):sureKapat();else if(t==='kura')kura();else if(t==='kuraKapat'){clearInterval(kuraSaat);$('kura').hidden=true;bildir()}
}
function tam(){var d=document,e=d.documentElement;if(d.fullscreenElement||d.webkitFullscreenElement)(d.exitFullscreen||d.webkitExitFullscreen).call(d);else{var f=e.requestFullscreen||e.webkitRequestFullscreen;if(f){var p=f.call(e);if(p&&p.catch)p.catch(function(){})}}}
function uyanik(){try{if(navigator.wakeLock)navigator.wakeLock.request('screen').catch(function(){})}catch(_){}}
document.addEventListener('visibilitychange',function(){if(!document.hidden&&bagli)uyanik()});
document.addEventListener('click',function(e){
 var b=e.target.closest?e.target.closest('button'):null;if(!b)return;var r=b.getAttribute('data-renk'),i=b.getAttribute('data-is'),sn=b.getAttribute('data-sn');
 if(r){renk=r;$('panel').hidden=true;return}if(sn){sureBaslat(Number(sn));$('panel').hidden=true;return}
 if(i!=='kalem'&&i!=='sureAc'&&i!=='kodGoster')$('panel').hidden=true;
 if(i==='tam')tam();else if(i==='kalem'){if(arac==='kalem'){arac='el';$('panel').hidden=true}else{arac='kalem';renkler()}araclar()}else if(i==='silgi'){arac=arac==='silgi'?'el':'silgi';araclar()}
 else if(i==='sureAc'){if($('panel').hidden||!$('panel').querySelector('[data-sn]')){$('panel').innerHTML=[1,2,3,5,10,15,20].map(function(d){return'<button type="button" data-sn="'+d*60+'">'+d+' dk</button>'}).join('');$('panel').hidden=false}else $('panel').hidden=true}
 else if(i==='sureKapat')sureKapat();else if(i==='yeniden'&&acik)ac(acik,1);
 else if(i==='kodGoster'){if($('panel').querySelector('.karekod')&&!$('panel').hidden)$('panel').hidden=true;else{$('panel').innerHTML='<div class="karekod">'+$('karekod').innerHTML+'</div>';$('panel').hidden=false}}
 else if(i==='bitir'){if(b.getAttribute('data-emin')){b.removeAttribute('data-emin');b.textContent='Dersi bitir';if(ref)ref.update({tahta:{b:true}}).catch(function(){});baslat(true)}else{b.setAttribute('data-emin','1');b.textContent='Emin misiniz?';setTimeout(function(){b.removeAttribute('data-emin');b.textContent='Dersi bitir'},3500)}}
 else if(i)komut(i)
});
document.addEventListener('keydown',function(e){if(!bagli)return;var k=e.key;if(k==='ArrowRight'||k==='PageDown'||k===' ')komut('ileri');else if(k==='ArrowLeft'||k==='PageUp')komut('geri');else if(k==='Escape')$('panel').hidden=true;else return;e.preventDefault()});
var boyut=null;window.addEventListener('resize',function(){clearTimeout(boyut);boyut=setTimeout(function(){if(belge)ciz();else if(acik&&acik.tur==='baglanti')baglantiAc(acik)},200)});
window.addEventListener('online',function(){if(!bagli)durum('Telefon bekleniyor')});window.addEventListener('offline',function(){durum('İnternet bağlantısı yok',true)});

/* Karekod telefonun kendi kamerasıyla okutulursa bu sayfa telefonda açılır: uygulamaya yönlendir. */
if(telefonda){
 $('acBaslik').textContent='Tahtaya bağlanın';$('kod').textContent=parametre.slice(0,3)+' '+parametre.slice(3);$('karekod').hidden=true;
 $('acMetin').innerHTML='Telefonda Koruk Asistan kuruluysa Tahtaya Gönder sayfasını açıp bu kodu yazın. Tarayıcıda kullanıyorsanız:<br><a class="telefon" href="../?tahta='+parametre+'">Koruk Asistan’da aç</a>';durum('Tahtanın ekranını açık tutun');return
}
try{firebase.initializeApp({apiKey:'AIzaSyDJUE-Guw0JD04xXMHPnQURtLXG91H9pCI',projectId:'okul-6e302',appId:'1:738103486583:web:da91129b1a08f2463efe72'});firebase.firestore().settings({experimentalAutoDetectLongPolling:true,merge:true});baslat(false)}
catch(e){console.warn('[Tahta]',e);durum('Tahta sayfası açılamadı. İnternet bağlantısını kontrol edip sayfayı yenileyin',true)}
})();
