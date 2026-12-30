/* Koruk Asistan — tahta ile telefonun ortak parçaları (tahta/tahta.js ve js/modules/tahta.js kullanır)
 * Kanal: Supabase Realtime yayınıyla anlık iletişim (Firestore okuma/yazma harcamaz). Telefonun iletileri imzalıdır; açık anahtar ders kaydındadır
 *        (yalnız öğretmen yazar), böylece ekrandaki kodu gören biri tahtaya bir şey gönderemez.
 * Tuval: sayfa çizimi, iki parmakla yakınlaştırma, kalem ve şekiller. Yazılar sayfanın genişlik/yükseklik oranıyla saklanır; iki ekranda aynı yere düşer. */
(function(g){
'use strict';
if(g.TahtaOrtak)return;
var ADRES='wss://ljmjtliprcsbwpfbqwsr.supabase.co/realtime/v1/websocket?vsn=1.0.0&apikey=sb_publishable_3mv-BQouYNYD_9Sd3UgdMA_GuAfhtj6',ARA=120;
var EC={name:'ECDSA',namedCurve:'P-256'},IMZA={name:'ECDSA',hash:'SHA-256'};
var kripto=function(){return g.crypto&&g.crypto.subtle},bayt=function(s){return new TextEncoder().encode(s)};
function b64(b){return btoa(String.fromCharCode.apply(null,new Uint8Array(b)))}
function coz64(s){var t=atob(s),a=new Uint8Array(t.length);for(var i=0;i<t.length;i++)a[i]=t.charCodeAt(i);return a}
function anahtarUret(){return kripto()?kripto().generateKey(EC,false,['sign','verify']).then(function(k){return kripto().exportKey('jwk',k.publicKey).then(function(j){return{gizli:k.privateKey,acik:{x:j.x,y:j.y}}})}):Promise.reject(new Error('kripto'))}

/* o: {ad, al(tur,veri), durum(acik), gizli?, acikAnahtar?()}  gizli varsa gönderilen imzalanır; acikAnahtar varsa gelen denetlenir. */
function Kanal(o){
 var ws=null,acik=false,bitti=false,ref=1,nabiz=null,bekle=null,deneme=0,konu='realtime:tahta-'+o.ad,no=Date.now(),sonNo=0,sonAnahtar='',dogrula=null,giden=Promise.resolve(),gelen=Promise.resolve();
 function ham(olay,yuk,t){ws.send(JSON.stringify({topic:t||konu,event:olay,payload:yuk,ref:String(++ref),join_ref:'1'}))}
 function durum(v){if(acik!==v){acik=v;o.durum&&o.durum(v)}}
 function kopar(){clearInterval(nabiz);durum(false);if(bitti)return;clearTimeout(bekle);bekle=setTimeout(baglan,Math.min(15000,1000*Math.pow(2,deneme++)))}
 function baglan(){
  if(bitti)return;clearTimeout(bekle);var w;try{w=ws=new WebSocket(ADRES)}catch(e){kopar();return}
  var cevap=true;
  w.onopen=function(){if(w!==ws)return;w.send(JSON.stringify({topic:konu,event:'phx_join',payload:{config:{broadcast:{self:false,ack:false},presence:{key:''},private:false}},ref:'1',join_ref:'1'}));clearInterval(nabiz);nabiz=setInterval(function(){if(!cevap){w.close();return}cevap=false;ham('heartbeat',{},'phoenix')},25000)};
  w.onmessage=function(e){if(w!==ws)return;var m;try{m=JSON.parse(e.data)}catch(_){return}cevap=true;
   if(m.event==='phx_reply'&&m.ref==='1'&&m.topic===konu){if(m.payload&&m.payload.status==='ok'){deneme=0;durum(true)}else w.close()}
   else if((m.event==='phx_error'||m.event==='phx_close')&&m.topic===konu)w.close();
   else if(m.event==='broadcast'&&m.topic===konu&&m.payload){var t=m.payload.event,p=m.payload.payload;if(p&&typeof p.v==='string')gelen=gelen.then(function(){return denetle(t,p)}).then(function(tamam){if(tamam&&!bitti)o.al(t,JSON.parse(p.v))}).catch(function(x){console.warn('[Tahta/kanal]',x&&x.message)})}};
  w.onclose=function(){if(w===ws)kopar()};w.onerror=function(){}
 }
 function denetle(t,p){
  if(!o.acikAnahtar)return !p.i;var a=o.acikAnahtar();if(!a||!p.i||!kripto())return false;var im=a.x+a.y;
  if(im!==sonAnahtar){sonAnahtar=im;sonNo=0;dogrula=kripto().importKey('jwk',{kty:'EC',crv:'P-256',x:a.x,y:a.y,ext:true},EC,false,['verify'])}
  if(!(p.n>sonNo))return false;
  return dogrula.then(function(k){return kripto().verify(IMZA,k,coz64(p.i),bayt(o.ad+'|'+t+'|'+p.n+'|'+p.v))}).then(function(v){if(v)sonNo=p.n;return v})
 }
 function yolla(t,v){
  if(!acik)return false;var j=JSON.stringify(v===undefined?null:v);
  function gonder(p){if(acik&&ws.readyState===1)ham('broadcast',{type:'broadcast',event:t,payload:p})}
  if(!o.gizli){gonder({v:j});return true}
  giden=giden.then(function(){var n=++no;return kripto().sign(IMZA,o.gizli,bayt(o.ad+'|'+t+'|'+n+'|'+j)).then(function(i){gonder({v:j,n:n,i:b64(i)})})}).catch(function(e){console.warn('[Tahta/kanal]',e&&e.message)});return true
 }
 function uyan(){if(!document.hidden&&!acik&&!bitti&&(!ws||ws.readyState>1)){deneme=0;baglan()}}
 document.addEventListener('visibilitychange',uyan);g.addEventListener('online',uyan);baglan();
 return{yolla:yolla,acikMi:function(){return acik},kapat:function(){bitti=true;clearTimeout(bekle);clearInterval(nabiz);document.removeEventListener('visibilitychange',uyan);g.removeEventListener('online',uyan);if(ws)try{ws.close()}catch(_){}acik=false}}
}

/* ── içerik ── */
var BOS={W:1600,H:900,SAYFA:20};
/* Çizilebilir belge: {pdf}|{resim}|{bos}, toplam. kok: pdf kitaplığının klasörü */
function belgeAc(o,veri,kok){
 if(o.tur==='bos')return Promise.resolve({bos:o.zemin||'duz',toplam:BOS.SAYFA});
 return Promise.resolve(veri).then(function(b){
  if(o.tur==='pdf'){g.pdfjsLib.GlobalWorkerOptions.workerSrc=new URL(kok+'pdf.worker.min.js',document.baseURI).href;return g.pdfjsLib.getDocument({data:b.slice(0),standardFontDataUrl:new URL(kok+'standard_fonts/',document.baseURI).href}).promise.then(function(p){return{pdf:p,toplam:p.numPages}})}
  return new Promise(function(ok,no){var i=new Image(),a=URL.createObjectURL(new Blob([b]));i.onload=function(){URL.revokeObjectURL(a);ok({resim:i,toplam:1})};i.onerror=function(){URL.revokeObjectURL(a);no(new Error('resim'))};i.src=a})
 })
}
function bosCiz(x,w,h,zemin){x.fillStyle='#fff';x.fillRect(0,0,w,h);if(zemin==='duz')return;var a=h/18;x.strokeStyle='#c3cfe6';x.lineWidth=Math.max(1,w/1600);x.beginPath();for(var i=1;i<18;i++){var y=Math.round(i*a*(zemin==='cizgili'?1.5:1))+.5;if(y<h){x.moveTo(0,y);x.lineTo(w,y)}}if(zemin==='kareli')for(var s=a;s<w;s+=a){x.moveTo(Math.round(s)+.5,0);x.lineTo(Math.round(s)+.5,h)}x.stroke()}

/* ── yazılar ── z:{i:kimlik,t:tür,c:renk,k:kalınlık/genişlik,n:[[x,y]…],m:metin} */
var RENK=[['#1b2145','Siyah'],['#d3283f','Kırmızı'],['#1f5fd6','Mavi'],['#117a44','Yeşil'],['#e8730c','Turuncu'],['#7a35c9','Mor'],['#f2c400','Sarı'],['#ffffff','Beyaz']];
var KALIN=[.0018,.0036,.0065,.012,.022],SILGI=[.018,.035,.06,.1,.16],SEKIL=[['cizgi','Düz çizgi'],['ok','Ok'],['kutu','Dikdörtgen'],['daire','Daire'],['ucgen','Üçgen']];
var IKON={el:'<path d="M8 12V5a1.5 1.5 0 0 1 3 0v5-6.5a1.5 1.5 0 0 1 3 0V10 5a1.5 1.5 0 0 1 3 0v9c0 4-2 7-6 7-3 0-4.5-1.5-6-4l-2-4c-.6-1.5 1.2-2.5 2.2-1.2z"/>',kalem:'<path d="m4 20 1-5L16 4l4 4L9 19zM14 6l4 4"/>',fosfor:'<path d="m9 14 8-10 4 3-8 10zM9 14l4 3-2 3H5z"/>',silgi:'<path d="M4 15 14 5l6 6-9 9H8zM9 10l6 6M11 20h10"/>',lazer:'<circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',yazi:'<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',sekil:'<rect x="3" y="3" width="11" height="11" rx="1"/><circle cx="15" cy="15" r="6"/>',cizgi:'<path d="M4 20 20 4"/>',ok:'<path d="M4 20 19 5M10 5h9v9"/>',kutu:'<rect x="3" y="6" width="18" height="12"/>',daire:'<circle cx="12" cy="12" r="9"/>',ucgen:'<path d="M12 4 21 20H3z"/>',geri:'<path d="M8 5 3 10l5 5M3 10h11a6 6 0 0 1 0 12h-3" transform="translate(0 -1.5)"/>',ileri:'<path d="m16 5 5 5-5 5M21 10H10a6 6 0 0 0 0 12h3" transform="translate(0 -1.5)"/>',cop:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',tam:'<path d="M9 3H3v6M15 3h6v6M9 21H3v-6M15 21h6v-6"/>',kapat:'<path d="M5 5l14 14M19 5 5 19"/>'};
function ikon(k){return'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+IKON[k]+'</svg>'}
function renkHtml(r){return RENK.map(function(x){return'<button type="button" data-renk="'+x[0]+'" style="background:'+x[0]+'" aria-label="'+x[1]+'" aria-pressed="'+(x[0]===r)+'"></button>'}).join('')}
function kalinHtml(k){return['Çok ince','İnce','Orta','Kalın','Çok kalın'].map(function(a,i){var c=[3,6,10,16,24][i];return'<button type="button" data-kalin="'+i+'" aria-label="'+a+'" aria-pressed="'+(i===k)+'"><i style="width:'+c+'px;height:'+c+'px"></i></button>'}).join('')}

function kalemYolu(x,n,w,h,bas,son){
 /* Noktaların ortasından geçen eğri: el yazısı köşeli görünmez. bas: ilk çizilecek nokta. */
 var i=Math.max(1,bas),o=function(a,b){return[(n[a][0]+n[b][0])/2*w,(n[a][1]+n[b][1])/2*h]};x.beginPath();
 if(n.length===1){x.moveTo(n[0][0]*w,n[0][1]*h);x.lineTo(n[0][0]*w+.1,n[0][1]*h);x.stroke();return}
 var p=i===1?[n[0][0]*w,n[0][1]*h]:o(i-2,i-1);x.moveTo(p[0],p[1]);for(;i<n.length;i++){var q=o(i-1,i);x.quadraticCurveTo(n[i-1][0]*w,n[i-1][1]*h,q[0],q[1])}
 if(son){var s=n[n.length-1];x.lineTo(s[0]*w,s[1]*h)}x.stroke()
}
function yaziCiz(x,z,w,h,bas,suruyor){
 var n=z.n,l=z.k*w;if(!n||!n.length)return;x.save();x.lineCap=x.lineJoin='round';x.lineWidth=Math.max(.6,l);x.strokeStyle=x.fillStyle=z.c||'#000';
 if(z.t==='silgi')x.globalCompositeOperation='destination-out';if(z.t==='fosfor'){x.globalAlpha=.38;x.lineCap='butt'}
 if(z.t==='yazi'){var b=z.k*w;x.font='700 '+b+'px Nunito,Arial,sans-serif';x.textBaseline='top';String(z.m||'').split('\n').forEach(function(s,i){x.fillText(s,n[0][0]*w,n[0][1]*h+i*b*1.25)})}
 else if(z.t==='kalem'||z.t==='silgi'||z.t==='fosfor')kalemYolu(x,n,w,h,bas||0,!suruyor);
 else{var a=n[0],s=n[n.length-1],X=a[0]*w,Y=a[1]*h,U=s[0]*w,V=s[1]*h;x.beginPath();
  if(z.t==='kutu')x.rect(Math.min(X,U),Math.min(Y,V),Math.abs(U-X),Math.abs(V-Y));
  else if(z.t==='daire')x.ellipse((X+U)/2,(Y+V)/2,Math.abs(U-X)/2,Math.abs(V-Y)/2,0,0,7);
  else if(z.t==='ucgen'){x.moveTo((X+U)/2,Y);x.lineTo(U,V);x.lineTo(X,V);x.closePath()}
  else{x.moveTo(X,Y);x.lineTo(U,V);if(z.t==='ok'){var d=Math.atan2(V-Y,U-X),r=Math.max(l*4,w*.014);x.moveTo(U-r*Math.cos(d-.5),V-r*Math.sin(d-.5));x.lineTo(U,V);x.lineTo(U-r*Math.cos(d+.5),V-r*Math.sin(d+.5))}}
  x.stroke()}
 x.restore()
}
var TURLER={kalem:1,fosfor:1,silgi:1,cizgi:1,ok:1,kutu:1,daire:1,ucgen:1,yazi:1},SERBEST={kalem:1,silgi:1};
/* Kanaldan gelen yazı doğrulanır: bozuk ya da aşırı büyük veri çizilmez. */
function temizYazi(z){if(!z||!TURLER[z.t]||typeof z.i!=='string'||!(z.k>0&&z.k<.5)||!Array.isArray(z.n))return null;var n=z.n.filter(function(p){return Array.isArray(p)&&isFinite(p[0])&&isFinite(p[1])});return{i:z.i.slice(0,24),t:z.t,c:/^#[0-9a-f]{6}$/i.test(z.c)?z.c:'#000000',k:+z.k,n:n,m:z.m?String(z.m).slice(0,400):undefined}}

/* o: {yolla(tur,veri), sayfa(yon), hazir(), metin(yer), basla(), tekerlek, kaydir, enCok} */
function Tuval(sahne,o){
 var kagit=document.createElement('div');kagit.className='tuval';sahne.appendChild(kagit);
 var belge=null,kimlik='',don=0,g0={z:1,x:.5,y:.5},olcu=null,no=0,arac='el',renk=RENK[1][0],kalin=1,yazilar={},yinele={},silinen={},acik=[],c1=null,c2=null,dot=null,dotSaat=null,keskin=null,parmak={},tutma=null,cizilen=null,sonDok=0,bekleyen={},saat=null,yok=false;
 var y=function(){return kimlik+':'+(belge?belge.sayfa:0)+':'+don},yuv=function(v){return Math.round(v*1e4)/1e4};
 var say=function(){var n=0;for(var k in parmak)n++;return n};
 function yolla(t,v){if(o.yolla)o.yolla(t,v)}
 /* Süren çizgi ve görünüm ARA ms'de bir gönderilir. */
 function sonra(t,f){bekleyen[t]=f;if(!saat)saat=setTimeout(bosalt,ARA)}
 function bosalt(){clearTimeout(saat);saat=null;var b=bekleyen;bekleyen={};for(var t in b){var v=b[t]();if(v)yolla(t,v)}}

 /* ── yerleşim ── */
 function yerles(){
  if(!olcu)return;var S=sahne.clientWidth,H=sahne.clientHeight,b=Math.min((S-(o.bosluk||0))/olcu.w,(H-(o.bosluk||0))/olcu.h),w=olcu.w*b*g0.z,h=olcu.h*b*g0.z;if(!(w>0))return;
  function eks(boy,ek,m){var s=ek/2-m*boy;return boy<=ek?(ek-boy)/2:Math.max(ek-boy,Math.min(0,s))}
  var l=eks(w,S,g0.x),t=eks(h,H,g0.y);g0.x=w<=S?.5:(S/2-l)/w;g0.y=h<=H?.5:(H/2-t)/h;
  kagit.style.width=w+'px';kagit.style.height=h+'px';kagit.style.left=l+'px';kagit.style.top=t+'px';dokunma()
 }
 function dokunma(){sahne.style.touchAction=belge?(o.kaydir&&arac==='el'&&g0.z===1?'pan-y':'none'):'auto'}
 function gorus(z,x,yy,benden){g0={z:Math.max(1,Math.min(6,z)),x:x,y:yy};if(g0.z<1.03)g0={z:1,x:.5,y:.5};yerles();clearTimeout(keskin);keskin=setTimeout(ciz,180);if(benden)sonra('v',function(){return[yuv(g0.z),yuv(g0.x),yuv(g0.y)]});if(o.gorus)o.gorus(g0.z)}
 /* (ex,ey) ekran noktası yerinde kalacak biçimde yakınlaştırır; dx,dy ek kaydırma */
 function odakla(z,ex,ey,oran){z=Math.max(1,Math.min(6,z));var S=sahne.getBoundingClientRect(),w=kagit.offsetWidth/g0.z*z,h=kagit.offsetHeight/g0.z*z;gorus(z,oran[0]+(S.width/2-(ex-S.left))/w,oran[1]+(S.height/2-(ey-S.top))/h,true)}
 function yer(ex,ey){var r=kagit.getBoundingClientRect();return[(ex-r.left)/r.width,(ey-r.top)/r.height]}
 function yakinlas(k){var S=sahne.getBoundingClientRect(),x=S.left+S.width/2,e=S.top+S.height/2;if(belge)odakla(g0.z*k,x,e,yer(x,e))}

 /* ── sayfa çizimi ── */
 function ciz(){
  if(!belge||yok)return Promise.resolve();var n=++no,c=document.createElement('canvas'),x=c.getContext('2d'),dpr=Math.min(2,g.devicePixelRatio||1),B=belge,is;
  function hazirla(w,h){olcu={w:w,h:h};yerles();var W=kagit.offsetWidth||1,p=Math.min(dpr,(o.enCok||4096)/Math.max(W,W*h/w));c.width=Math.max(1,Math.round(W*p));c.height=Math.max(1,Math.round(W*h/w*p));return c.width/w}
  if(B.pdf)is=B.pdf.getPage(B.sayfa).then(function(p){if(n!==no)return;var d=(p.rotate+don)%360,v=p.getViewport({scale:1,rotation:d}),k=hazirla(v.width,v.height);return p.render({canvasContext:x,viewport:p.getViewport({scale:k,rotation:d}),background:'#fff'}).promise});
  else if(B.bos){hazirla(BOS.W,BOS.H);bosCiz(x,c.width,c.height,B.bos);is=Promise.resolve()}
  else{var i=B.resim,yan=don%180!==0,k=hazirla(yan?i.naturalHeight:i.naturalWidth,yan?i.naturalWidth:i.naturalHeight);x.translate(c.width/2,c.height/2);x.rotate(don*Math.PI/180);x.drawImage(i,-i.naturalWidth*k/2,-i.naturalHeight*k/2,i.naturalWidth*k,i.naturalHeight*k);is=Promise.resolve()}
  return is.then(function(){if(n!==no||yok)return;var a=document.createElement('canvas'),b=document.createElement('canvas');a.width=b.width=c.width;a.height=b.height=c.height;kagit.replaceChildren(c,a,b);if(dot)kagit.appendChild(dot);c1=a;c2=b;yazCiz();acikCiz();if(o.hazir)o.hazir()}).catch(function(e){console.warn('[Tahta/sayfa]',e&&e.message)})
 }
 function yazCiz(){if(!c1)return;var x=c1.getContext('2d');x.clearRect(0,0,c1.width,c1.height);(yazilar[y()]||[]).forEach(function(z){if(acik.indexOf(z)<0)yaziCiz(x,z,c1.width,c1.height)})}
 function acikCiz(){if(!c2)return;var x=c2.getContext('2d'),l=yazilar[y()]||[];x.clearRect(0,0,c2.width,c2.height);acik.forEach(function(z){if(l.indexOf(z)>=0)yaziCiz(x,z,c2.width,c2.height)})}
 /* Kalem ve silgi doğrudan asıl katmana eklenir; şekil ve fosforlu bitene dek üst katmanda durur. */
 function ekCiz(z,bas,bitti){if(!c1)return;if(SERBEST[z.t]){yaziCiz(c1.getContext('2d'),z,c1.width,c1.height,bas,!bitti);return}var i=acik.indexOf(z);if(bitti){if(i>=0)acik.splice(i,1);yaziCiz(c1.getContext('2d'),z,c1.width,c1.height)}else if(i<0)acik.push(z);acikCiz()}
 function lazer(p){if(!dot){dot=document.createElement('i');dot.className='lazer';kagit.appendChild(dot)}dot.style.left=p[0]*100+'%';dot.style.top=p[1]*100+'%';dot.hidden=false;clearTimeout(dotSaat);dotSaat=setTimeout(function(){dot.hidden=true},1100)}

 /* ── dokunma ── */
 function basla(e){
  var p=yer(e.clientX,e.clientY).map(yuv);if(arac==='lazer'){cizilen={lazer:1};lazer(p);sonra('l',function(){return p});return}
  if(arac==='yazi'){if(o.metin)o.metin(p);return}
  var t=e.buttons===32?'silgi':arac,k=(t==='silgi'?SILGI[kalin]:KALIN[kalin]*(t==='fosfor'?5:1))/g0.z,z={i:Date.now().toString(36)+Math.random().toString(36).slice(2,6),t:t,c:renk,k:+k.toFixed(6),n:[p]},a=y();
  (yazilar[a]=yazilar[a]||[]).push(z);delete yinele[a];cizilen={z:z,y:a,g:0,an:Date.now()};ekCiz(z,0,false);yayin()
 }
 function yayin(son){var c=cizilen;if(!c||!c.z)return;var f=function(){var z=c.z,s=SERBEST[z.t]||z.t==='fosfor',b=s?c.g:0,n=s?z.n.slice(b):[z.n[0],z.n[z.n.length-1]];c.g=z.n.length;return{y:c.y,z:{i:z.i,t:z.t,c:z.c,k:z.k,n:n},b:b,s:son?1:0}};if(son){delete bekleyen.s;yolla('s',f())}else sonra('s',f)}
 function surdur(e){
  var c=cizilen,p;if(c.lazer){p=yer(e.clientX,e.clientY).map(yuv);lazer(p);sonra('l',function(){return p});return}
  var z=c.z,ilk=z.n.length,l=e.getCoalescedEvents?e.getCoalescedEvents():[];if(!l.length)l=[e];
  l.forEach(function(q){p=yer(q.clientX,q.clientY).map(yuv);if(SERBEST[z.t]||z.t==='fosfor'){var s=z.n[z.n.length-1];if(Math.abs(p[0]-s[0])+Math.abs(p[1]-s[1])>.0011/g0.z)z.n.push(p)}else z.n[1]=p});
  if(z.n.length!==ilk||!SERBEST[z.t])ekCiz(z,ilk,false);yayin()
 }
 function bitir(){var c=cizilen;cizilen=null;if(!c||!c.z)return;if(!SERBEST[c.z.t]&&c.z.t!=='fosfor'&&c.z.n.length<2){kaldir(c.y,c.z.i);yolla('g',{y:c.y,i:c.z.i});return}ekCiz(c.z,c.z.n.length,true);cizilen=c;yayin(true);cizilen=null;if(o.degisti)o.degisti()}
 function vazgec(){var c=cizilen;cizilen=null;delete bekleyen.s;if(c&&c.z){kaldir(c.y,c.z.i);yolla('g',{y:c.y,i:c.z.i})}}
 function ikiParmak(){var l=[];for(var k in parmak)l.push(parmak[k]);var a=l[0],b=l[1];return{d:Math.max(20,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2}}
 function bas(e){
  if(!belge||(e.pointerType==='mouse'&&e.button!==0))return;if(o.basla)o.basla();parmak[e.pointerId]={x:e.clientX,y:e.clientY};try{sahne.setPointerCapture(e.pointerId)}catch(_){}
  var n=say();
  if(n===2){if(cizilen){if(cizilen.z&&Date.now()-cizilen.an>450)bitir();else vazgec()}var q=ikiParmak();tutma={iki:true,d:q.d,z:g0.z,o:yer(q.x,q.y)};return}
  if(n>2)return;if(arac==='el')tutma={x:e.clientX,y:e.clientY,o:yer(e.clientX,e.clientY),z:g0.z};else{e.preventDefault();basla(e)}
 }
 function tasi(e){
  var p=parmak[e.pointerId];if(!p)return;p.x=e.clientX;p.y=e.clientY;
  if(tutma&&tutma.iki){if(say()<2)return;var q=ikiParmak();odakla(tutma.z*q.d/tutma.d,q.x,q.y,tutma.o)}
  else if(cizilen)surdur(e);else if(tutma&&g0.z>1&&Math.abs(e.clientX-tutma.x)+Math.abs(e.clientY-tutma.y)>4){tutma.oynadi=true;odakla(g0.z,e.clientX,e.clientY,tutma.o)}
 }
 function birak(e){
  if(!parmak[e.pointerId])return;delete parmak[e.pointerId];
  if(cizilen){bitir();return}
  if(tutma&&tutma.iki){if(!say())tutma=null;return}
  if(!tutma)return;var t=tutma,dx=e.clientX-t.x,dy=e.clientY-t.y;tutma=null;if(e.type!=='pointerup'||t.oynadi)return;
  if(g0.z===1&&Math.abs(dx)>60&&Math.abs(dy)<Math.abs(dx)*.7){if(o.sayfa)o.sayfa(dx<0?1:-1);return}
  if(Math.abs(dx)+Math.abs(dy)<14){var s=Date.now();if(s-sonDok<340){sonDok=0;if(g0.z>1)gorus(1,.5,.5,true);else odakla(2.5,e.clientX,e.clientY,yer(e.clientX,e.clientY))}else sonDok=s}
 }
 function teker(e){if(!belge||(!o.tekerlek&&!e.ctrlKey))return;e.preventDefault();odakla(g0.z*Math.exp(-e.deltaY*(e.ctrlKey?.008:.0016)),e.clientX,e.clientY,yer(e.clientX,e.clientY))}
 sahne.addEventListener('pointerdown',bas);sahne.addEventListener('pointermove',tasi);sahne.addEventListener('pointerup',birak);sahne.addEventListener('pointercancel',birak);sahne.addEventListener('wheel',teker,{passive:false});

 /* ── yazı listesi ── */
 function kaldir(a,i){var l=yazilar[a]||[],n=l.filter(function(z){return z.i!==i});acik=acik.filter(function(z){return z.i!==i});yazilar[a]=n;if(a===y()){yazCiz();acikCiz()}return l.length!==n.length}
 function paketle(a){var l=yazilar[a]||[],p=[],b=0,ilk=true;function at(){yolla('t',{y:a,l:p,e:ilk?0:1});ilk=false;p=[];b=0}l.forEach(function(z){if(acik.indexOf(z)>=0||(cizilen&&cizilen.z===z))return;p.push(z);b+=JSON.stringify(z).length;if(b>60000)at()});if(p.length||ilk)at()}
 var api={
  goster:function(id,b,s,d){kimlik=id;belge=b;belge.sayfa=Math.max(1,Math.min(b.toplam,s||1));don=d||0;g0={z:1,x:.5,y:.5};cizilen=tutma=null;parmak={};acik=[];if(o.gorus)o.gorus(1);return ciz()},
  bosalt:function(html){no++;belge=null;kimlik='';olcu=c1=c2=dot=null;clearTimeout(keskin);kagit.removeAttribute('style');kagit.innerHTML=html||'';dokunma()},
  git:function(s,d){if(!belge)return false;s=Math.max(1,Math.min(belge.toplam,s));d=d===undefined?don:d;if(s===belge.sayfa&&d===don)return false;if(cizilen)bitir();bosalt();belge.sayfa=s;if(d!==don)g0={z:1,x:.5,y:.5};else if(g0.z>1)g0.y=0;don=d;acik=[];ciz();return true},
  boyut:function(){if(belge){yerles();ciz()}},
  yakinlas:yakinlas,sigdir:function(){if(belge)gorus(1,.5,.5,true)},gorusAl:function(v){if(belge&&!(tutma&&(tutma.iki||tutma.oynadi))&&Array.isArray(v)&&v.every(isFinite))gorus(v[0],v[1],v[2],false)},gorus:function(){return[yuv(g0.z),yuv(g0.x),yuv(g0.y)]},
  arac:function(a){if(a!==undefined){arac=a;sahne.classList.toggle('yaziyor',a!=='el');dokunma()}return arac},renk:function(r){if(r)renk=r;return renk},kalin:function(k){if(k!==undefined)kalin=Number(k);return kalin},
  metinEkle:function(p,m){m=String(m||'').trim();if(!belge||!m)return;var a=y(),z={i:Date.now().toString(36)+Math.random().toString(36).slice(2,6),t:'yazi',c:renk,k:+([.018,.026,.038,.056,.085][kalin]/g0.z).toFixed(6),n:[p],m:m.slice(0,400)};(yazilar[a]=yazilar[a]||[]).push(z);delete yinele[a];ekCiz(z,0,true);yolla('s',{y:a,z:z,b:0,s:1})},
  geri:function(){var a=y(),l=yazilar[a]||[],z=l[l.length-1];if(!z){if(silinen[a]){yazilar[a]=silinen[a];delete silinen[a];yazCiz();paketle(a)}return}(yinele[a]=yinele[a]||[]).push(z);kaldir(a,z.i);yolla('g',{y:a,i:z.i})},
  yinele:function(){var a=y(),z=(yinele[a]||[]).pop();if(!z)return;(yazilar[a]=yazilar[a]||[]).push(z);yazCiz();yolla('s',{y:a,z:z,b:0,s:1})},
  temizle:function(){var a=y();if(!(yazilar[a]||[]).length)return;silinen[a]=yazilar[a];yazilar[a]=[];acik=[];delete yinele[a];yazCiz();acikCiz();yolla('x',{y:a})},
  /* karşı ekrandan gelen */
  al:function(t,v){
   if(!v)return;var a=String(v.y||'').slice(0,60);
   if(t==='s'){var z=temizYazi(v.z);if(!z)return;var l=yazilar[a]=yazilar[a]||[],e=l.filter(function(q){return q.i===z.i})[0],b=v.b|0;if(e){if(b&&e.n.length>=b)e.n=e.n.slice(0,b).concat(z.n);else if(!b)e.n=z.n}else{if(l.length>3000)return;e=z;l.push(e)}if(a===y())ekCiz(e,b,!!v.s)}
   else if(t==='g')kaldir(a,String(v.i));
   else if(t==='x'){silinen[a]=yazilar[a];yazilar[a]=[];if(a===y()){acik=[];yazCiz();acikCiz()}}
   else if(t==='t'&&Array.isArray(v.l)){var y2=v.l.map(temizYazi).filter(Boolean);yazilar[a]=v.e?(yazilar[a]||[]).concat(y2):y2;if(a===y()){acik=[];yazCiz();acikCiz()}}
   else if(t==='l'&&belge&&Array.isArray(v)&&v.every(isFinite))lazer(v)
   else if(t==='v')api.gorusAl(v)
  },
  anahtar:y,sayfa:function(){return belge?belge.sayfa:0},toplam:function(){return belge?belge.toplam:0},don:function(){return don},kimlik:function(){return kimlik},belgeVar:function(){return !!belge},
  var:function(a){return !!yazilar[a||y()]},paketle:function(a){paketle(a||y())},hepsi:function(){Object.keys(yazilar).forEach(function(a){if(yazilar[a].length)paketle(a)})},sifirla:function(){yazilar={};yinele={};silinen={};api.bosalt('')},
  kapat:function(){yok=true;clearTimeout(saat);clearTimeout(keskin);clearTimeout(dotSaat)}
 };
 return api
}
g.TahtaOrtak={Kanal:Kanal,Tuval:Tuval,belgeAc:belgeAc,anahtarUret:anahtarUret,ikon:ikon,renkHtml:renkHtml,kalinHtml:kalinHtml,SEKIL:SEKIL,temizYazi:temizYazi};
})(window);
