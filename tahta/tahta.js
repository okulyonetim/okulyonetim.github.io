/* Koruk Asistan — Tahta sayfası
 * Giriş istemez: ekranda 6 haneli kod ve karekod durur, telefondaki Koruk Asistan bu koda bağlanır (oy_tahta/{kod}, js/core/tahta-servis.js).
 * Kayıtta yalnız "ne açık, hangi komut geldi" bilgisi vardır; dosyalar Supabase'den doğrudan indirilir. Tahta kayda yalnız "tahta" alanını yazar.
 * Çizim, yakınlaştırma ve telefonla canlı iletişim ortak dosyadadır (tahta/ortak.js).
 * Kod 31 harf/rakamdan üretilir (yaklaşık 887 milyon olasılık); ders bitince kayıt ve dosyalar silinir. */
(function(){
'use strict';
var ALFABE='23456789ABCDEFGHJKMNPQRSTUVWXYZ',$=function(id){return document.getElementById(id)};
var parametre=(location.search.slice(1).split('&')[0]||'').toUpperCase(),telefonda=/^[A-Z2-9]{6}$/.test(parametre);
var kod='',ref=null,birak=null,kayit=null,bagli=false,sonKomut=null,acik=null,acNo=0,kalemTuru='kalem',sekil='cizgi',kanal=null,telefon=0,oturum=Math.random().toString(36).slice(2,8),dosyalar={},yazSaat=null,sonYazilan='',sureBitis=0,sureSaat=null,kuraSaat=null,secilen=[],gorunen={};
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function guvenli(u){return /^https:\/\//i.test(String(u||''))?String(u):''}
function kodUret(){var a=new Uint8Array(24),s='';(window.crypto||window.msCrypto).getRandomValues(a);for(var i=0;i<a.length&&s.length<6;i++)if(a[i]<248)s+=ALFABE[a[i]%31];return s.length===6?s:kodUret()}
function durum(m,hata){$('durum').textContent=m;$('durum').className='durum'+(hata?' hata':'')}
function sakla(v){try{v?sessionStorage.setItem('tahta.kod',v):sessionStorage.removeItem('tahta.kod')}catch(_){}}
function sakli(){try{return sessionStorage.getItem('tahta.kod')||''}catch(_){return''}}

/* ── bağlantı ── */
function baslat(yeni){
 if(birak)birak();if(kanal){kanal.kapat();kanal=null}telefon=0;kod=!yeni&&/^[A-Z2-9]{6}$/.test(sakli())?sakli():kodUret();sakla(kod);
 $('kod').textContent=kod.slice(0,3)+' '+kod.slice(3);$('kodKucuk').textContent=kod.slice(0,3)+' '+kod.slice(3);
 var q=qrcode(0,'M');q.addData(location.origin+location.pathname+'?'+kod);q.make();$('karekod').innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true});
 kayit=null;bagli=false;sonKomut=null;acik=null;acNo++;dosyalar={};gorunen={};secilen=[];sonYazilan='';sureKapat();$('kura').hidden=$('perde').hidden=$('panel').hidden=true;tuval.sifirla();arac('el');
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
 if(d.imza&&!kanal)kanal=TahtaOrtak.Kanal({ad:kod,al:canli,acikAnahtar:function(){return kayit&&kayit.imza},durum:function(v){if(v)setTimeout(function(){canliDurum(true)},0)}});
 $('kuraDugme').hidden=!(d.sinif&&d.sinif.liste&&d.sinif.liste.length);
 var o=(d.ogeler||[]).filter(function(x){return x.id===d.acik})[0]||null;
 if(!o){if(acik||ilk){acik=null;acNo++;bosEkran()}}
 else if(!acik||acik.id!==o.id){var y=gorunen[o.id];ac(o,y?y.s:1,y?y.d:0)}
 var k=d.komut;if(sonKomut===null)sonKomut=k?k.n:0;else if(k&&k.n>sonKomut){sonKomut=k.n;komut(k.t,k.v)}
 bildir()
}
/* Telefona durum: açık öğe, sayfa, toplam, perde, seçilen öğrenci. Canlı bağlantı varsa anında oradan gider, kayda seyrek yazılır. */
function durumu(){return{a:acik?acik.id:'',s:tuval.sayfa(),t:tuval.toplam(),p:!$('perde').hidden,k:$('kura').hidden?'':String($('kura').querySelector('strong').textContent).slice(0,60)}}
function canliDurum(tam){var t=durumu();t.d=tuval.don();t.o=oturum;t.n=sonKomut||0;if(tam)t.g=tuval.gorus();yolla('d',t)}
var sonCanli='';
function bildir(){var c=JSON.stringify([durumu(),tuval.don()]);if(c!==sonCanli){sonCanli=c;canliDurum()}clearTimeout(yazSaat);yazSaat=setTimeout(function(){if(!bagli||!ref)return;var t=durumu(),j=JSON.stringify(t);if(j===sonYazilan)return;sonYazilan=j;ref.update({tahta:t}).catch(function(){sonYazilan=''})},canliMi()&&sonYazilan?6000:450)}
function canliMi(){return !!kanal&&kanal.acikMi()&&Date.now()-telefon<9e5}
function yolla(t,v){return !!kanal&&bagli&&kanal.yolla(t,v)}
function canli(t,v){
 telefon=Date.now();
 if(t==='iste'){canliDurum(true);if(tuval.belgeVar())tuval.paketle(v&&v.y?String(v.y).slice(0,60):'')}
 else if(t==='k'){if(v&&v.n>(sonKomut||0)){sonKomut=v.n;komut(v.t,v.v)}canliDurum()}
 else tuval.al(t,v)
}

/* ── içerik ── */
function bosEkran(){tuval.bosalt('<div class="bekle">'+(kayit&&(kayit.ogeler||[]).length?'Telefondan bir dosya seçin':'Bağlandı. Telefondan fotoğraf, PDF, boş sayfa ya da bağlantı gönderin')+'</div>');sayfaYaz()}
function indir(o){var u=guvenli(o.url);if(!u)return Promise.reject(new Error('adres'));if(!dosyalar[o.id])dosyalar[o.id]=fetch(u).then(function(r){if(!r.ok)throw new Error('ağ '+r.status);return r.arrayBuffer()}).catch(function(e){delete dosyalar[o.id];throw e});return dosyalar[o.id]}
function ac(o,sayfa,don){
 acik=o;var no=++acNo;$('panel').hidden=true;tuval.bosalt('<div class="bekle">'+esc(o.ad||'Dosya')+' açılıyor…</div>');sayfaYaz();
 if(o.tur==='baglanti'){baglantiAc(o);return}
 if(o.tur==='dosya'){var u=guvenli(o.url);tuval.bosalt('<div class="kart"><h2>'+esc(o.ad)+'</h2><p>Bu dosya tahtadaki programda açılır. İndirdikten sonra ekranın altındaki ya da İndirilenler’deki dosyaya dokunun.</p><a href="'+esc(u+(u.indexOf('?')<0?'?':'&')+'download='+encodeURIComponent(o.ad||'dosya'))+'" download>İndir ve aç</a></div>');return}
 (o.tur==='bos'?Promise.resolve():indir(o)).then(function(b){return TahtaOrtak.belgeAc(o,b,'../assets/vendor/pdf/')}).then(function(x){if(no===acNo)return tuval.goster(o.id,x,sayfa||1,don||0)}).catch(function(e){console.warn('[Tahta/aç]',e&&e.message);if(no!==acNo)return;tuval.bosalt('<div class="bekle">'+esc(o.ad||'Dosya')+' açılamadı. İnternet bağlantısını kontrol edin.<br><br><button type="button" data-is="yeniden">Yeniden dene</button></div>')})
}
function baglantiAc(o){
 var u=guvenli(o.url),m=/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(u),s=$('sahne');
 if(m){var g=Math.min(s.clientWidth-20,(s.clientHeight-20)*16/9);tuval.bosalt('<iframe width="'+Math.round(g)+'" height="'+Math.round(g*9/16)+'" src="https://www.youtube-nocookie.com/embed/'+m[1]+'?rel=0" title="Video" allow="autoplay; fullscreen; encrypted-media" allowfullscreen></iframe>');return}
 tuval.bosalt('<div class="kart"><h2>'+esc(o.ad&&o.ad!==u?o.ad:u.replace(/^https:\/\/(www\.)?/,'').split('/')[0])+'</h2><p>'+esc(u.slice(0,120))+'</p><a href="'+esc(u)+'" target="_blank" rel="noopener">Bağlantıyı aç</a></div>')
}
function sayfaYaz(){$('sayfa').textContent=tuval.toplam()&&!(acik&&acik.tur==='bos')?tuval.sayfa()+' / '+tuval.toplam():tuval.toplam()?'Sayfa '+tuval.sayfa():''}
function git(n){if(tuval.git(n))yazGorunen()}
function yazGorunen(){if(acik&&tuval.belgeVar())gorunen[acik.id]={s:tuval.sayfa(),d:tuval.don()};sayfaYaz();bildir()}

/* ── araçlar ── */
var tuval=TahtaOrtak.Tuval($('sahne'),{tekerlek:true,bosluk:24,yolla:yolla,sayfa:function(y){komut(y>0?'ileri':'geri')},hazir:yazGorunen,basla:function(){$('panel').hidden=true},gorus:function(z){$('oran').textContent='%'+Math.round(z*100)},metin:function(p){
 $('panel').innerHTML='<form><input name="m" maxlength="200" autocomplete="off" placeholder="Yazıyı yazın"><button type="submit">Ekle</button></form>';$('panel').hidden=false;var f=$('panel').querySelector('form');setTimeout(function(){f.m.focus()},30);f.onsubmit=function(e){e.preventDefault();tuval.metinEkle(p,f.m.value);$('panel').hidden=true}}});
var CIZEN={kalem:1,fosfor:1,lazer:1};
function arac(a){
 tuval.arac(a);if(CIZEN[a])kalemTuru=a;if(TahtaOrtak.SEKIL.some(function(s){return s[0]===a}))sekil=a;
 var d=CIZEN[a]?'kalem':a==='el'||a==='silgi'||a==='yazi'?a:'sekil';document.querySelectorAll('[data-arac]').forEach(function(b){b.setAttribute('aria-pressed',String(b.getAttribute('data-arac')===d))})
}
/* Seçili aracın türü, rengi ve kalınlığı. Çizmeye başlayınca kapanır. */
function secenek(){
 var a=tuval.arac(),h='',tus=function(l){return'<div>'+l.map(function(x){return'<button type="button" class="tur" data-tur="'+x[0]+'" aria-pressed="'+(x[0]===a)+'">'+TahtaOrtak.ikon(x[0])+x[1]+'</button>'}).join('')+'</div>'};
 if(a==='el'){$('panel').hidden=true;return}
 if(CIZEN[a])h=tus([['kalem','Kalem'],['fosfor','Fosforlu'],['lazer','Lazer']]);else if(a==='silgi')h='<div><button type="button" class="tur" data-is="temizle">'+TahtaOrtak.ikon('cop')+'Sayfadaki yazıları sil</button></div>';else if(a!=='yazi')h=tus(TahtaOrtak.SEKIL);
 if(a!=='silgi'&&a!=='lazer')h+='<div>'+TahtaOrtak.renkHtml(tuval.renk())+'</div>';if(a!=='lazer')h+='<div>'+TahtaOrtak.kalinHtml(tuval.kalin())+'</div>';if(a==='yazi')h+='<p>Yazının başlayacağı yere dokunun</p>';
 $('panel').innerHTML='<div class="secenek">'+h+'</div>';$('panel').hidden=false
}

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
 if(t==='ileri')git(tuval.sayfa()+1);else if(t==='geri')git(tuval.sayfa()-1);else if(t==='bas')git(1);else if(t==='son'){if(!(acik&&acik.tur==='bos'))git(tuval.toplam())}
 else if(t==='yakin')tuval.yakinlas(1.4);else if(t==='uzak')tuval.yakinlas(1/1.4);else if(t==='sigdir')tuval.sigdir()
 else if(t==='dondur'){if(tuval.git(tuval.sayfa(),(tuval.don()+90)%360))yazGorunen()}
 else if(t==='temizle')tuval.temizle();else if(t==='geriAl')tuval.geri();else if(t==='yinele')tuval.yinele()
 else if(t==='perde')perde(v);else if(t==='sure')v?sureBaslat(v):sureKapat();else if(t==='kura')kura();else if(t==='kuraKapat'){clearInterval(kuraSaat);$('kura').hidden=true;bildir()}
}
function tam(){var d=document,e=d.documentElement;if(d.fullscreenElement||d.webkitFullscreenElement)(d.exitFullscreen||d.webkitExitFullscreen).call(d);else{var f=e.requestFullscreen||e.webkitRequestFullscreen;if(f){var p=f.call(e);if(p&&p.catch)p.catch(function(){})}}}
function uyanik(){try{if(navigator.wakeLock)navigator.wakeLock.request('screen').catch(function(){})}catch(_){}}
document.addEventListener('visibilitychange',function(){if(!document.hidden&&bagli)uyanik()});
document.addEventListener('click',function(e){
 var b=e.target.closest?e.target.closest('button'):null;if(!b||b.type==='submit')return;var ar=b.getAttribute('data-arac'),tu=b.getAttribute('data-tur'),ka=b.getAttribute('data-kalin'),r=b.getAttribute('data-renk'),i=b.getAttribute('data-is'),sn=b.getAttribute('data-sn');
 if(ar){var secili=b.getAttribute('aria-pressed')==='true';if(secili&&!$('panel').hidden){$('panel').hidden=true;return}arac(ar==='kalem'?kalemTuru:ar==='sekil'?sekil:ar);secenek();return}
 if(tu){arac(tu);secenek();return}if(r){tuval.renk(r);secenek();return}if(ka){tuval.kalin(ka);secenek();return}if(sn){sureBaslat(Number(sn));$('panel').hidden=true;return}
 if(i!=='sureAc'&&i!=='kodGoster')$('panel').hidden=true;
 if(i==='tam')tam();
 else if(i==='sureAc'){if($('panel').hidden||!$('panel').querySelector('[data-sn]')){$('panel').innerHTML=[1,2,3,5,10,15,20].map(function(d){return'<button type="button" data-sn="'+d*60+'">'+d+' dk</button>'}).join('');$('panel').hidden=false}else $('panel').hidden=true}
 else if(i==='sureKapat')sureKapat();else if(i==='yeniden'&&acik)ac(acik,1,0);
 else if(i==='kodGoster'){if($('panel').querySelector('.karekod')&&!$('panel').hidden)$('panel').hidden=true;else{$('panel').innerHTML='<div class="karekod">'+$('karekod').innerHTML+'</div>';$('panel').hidden=false}}
 else if(i==='bitir'){if(b.getAttribute('data-emin')){b.removeAttribute('data-emin');b.textContent='Dersi bitir';if(ref)ref.update({tahta:{b:true}}).catch(function(){});baslat(true)}else{b.setAttribute('data-emin','1');b.textContent='Emin misiniz?';setTimeout(function(){b.removeAttribute('data-emin');b.textContent='Dersi bitir'},3500)}}
 else if(i)komut(i)
});
document.addEventListener('keydown',function(e){if(!bagli||e.target.tagName==='INPUT')return;var k=e.key;if((e.ctrlKey||e.metaKey)&&k.toLowerCase()==='z'){komut(e.shiftKey?'yinele':'geriAl');e.preventDefault();return}if(k==='ArrowRight'||k==='PageDown'||k===' ')komut('ileri');else if(k==='ArrowLeft'||k==='PageUp')komut('geri');else if(k==='Escape')$('panel').hidden=true;else return;e.preventDefault()});
var boyut=null;window.addEventListener('resize',function(){clearTimeout(boyut);boyut=setTimeout(function(){if(tuval.belgeVar())tuval.boyut();else if(acik&&acik.tur==='baglanti')baglantiAc(acik)},200)});
window.addEventListener('online',function(){if(!bagli)durum('Telefon bekleniyor')});window.addEventListener('offline',function(){durum('İnternet bağlantısı yok',true)});

document.querySelectorAll('[data-ikon]').forEach(function(b){b.insertAdjacentHTML('afterbegin',TahtaOrtak.ikon(b.getAttribute('data-ikon')))});

/* Karekod telefonun kendi kamerasıyla okutulursa bu sayfa telefonda açılır: uygulamaya yönlendir. */
if(telefonda){
 $('acBaslik').textContent='Tahtaya bağlanın';$('kod').textContent=parametre.slice(0,3)+' '+parametre.slice(3);$('karekod').hidden=true;
 $('acMetin').innerHTML='Telefonda Koruk Asistan kuruluysa Tahtaya Gönder sayfasını açıp bu kodu yazın. Tarayıcıda kullanıyorsanız:<br><a class="telefon" href="../?tahta='+parametre+'">Koruk Asistan’da aç</a>';durum('Tahtanın ekranını açık tutun');return
}
try{firebase.initializeApp({apiKey:'AIzaSyDJUE-Guw0JD04xXMHPnQURtLXG91H9pCI',projectId:'okul-6e302',appId:'1:738103486583:web:da91129b1a08f2463efe72'});firebase.firestore().settings({experimentalAutoDetectLongPolling:true,merge:true});baslat(false)}
catch(e){console.warn('[Tahta]',e);durum('Tahta sayfası açılamadı. İnternet bağlantısını kontrol edip sayfayı yenileyin',true)}
})();
