/* Koruk Asistan — Yerleştirme motoru
 * Sayfa üstünde yazı, resim, kutu, çizgi ve kalem nesnelerini ekleme, sürükleme, boyutlandırma, döndürme, hizalama ve geri alma.
 * Klasör Sırtlığı › Serbest tasarım (folder-spine-tasarim.js) ve PDF Araçları (pdf-araclari.js) bu motoru ortak kullanır.
 * Ölçü birimi her yerde punto (1/72 inç). Görünüm merkezi CSS'tedir: css/design-system-base.css → ".ka-tv-" kuralları.
 */
(function(global){
'use strict';
if(global.YerlesimMotoru)return;
const document=global.document,window=global;
const $=(s,k=document)=>k.querySelector(s),$$=(s,k=document)=>[...k.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kimlik=()=>'n'+Date.now().toString(36)+Math.random().toString(36).slice(2,9);
const klon=o=>JSON.parse(JSON.stringify(o));
const buyuk=s=>String(s??'').toLocaleUpperCase('tr-TR'),kucuk=s=>String(s??'').toLocaleLowerCase('tr-TR');
const sadeYaz=s=>kucuk(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i');
const gecikmeli=(f,ms=250)=>{let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>f(...a),ms)}};
const CIZIM={ev:'M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5',pdf:'M6 2h8l5 5v15H6zM14 2v5h5M9 13h7M9 17h5',klasor:'M3 6h6l2 2h10v11H3z',resim:'M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 5M15.5 8.5h.01',okul:'M3 10l9-6 9 6M5 9v11h14V9M10 20v-6h4v6',imlec:'M5 3l14 8-6 2-3 6z',yazi:'M5 7V4h14v3M12 4v16M9 20h6',degis:'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',kalem:'M3 18c4-9 6 3 9-3s4-9 9-8',vurgu:'M5 15l8-9 5 5-8 8H5zM3 21h18',kutu:'M4 5h16v14H4z',elips:'M12 5c5 0 9 3 9 7s-4 7-9 7-9-3-9-7 4-7 9-7z',cizgi:'M5 19L19 5',ok2:'M5 19L19 5M10 5h9v9',kapat2:'M4 6h16v12H4zM4 14l8-8M8 18L20 6M14 18l6-6',onay:'M4 13l5 5L20 6',geri:'M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6',ileri:'M15 7l5 5-5 5M20 12H10a6 6 0 0 0-6 6',yazici:'M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7z',eksi:'M5 12h14',kilit:'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',sol:'M15 5l-7 7 7 7',ac:'M6 15l6-6 6 6',kis:'M6 9l6 6 6-6',sigdir:'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',sagok:'M9 5l7 7-7 7',cift:'M8 8h12v12H8zM16 8V4H4v12h4',sil:'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14',sag:'M20 11a8 8 0 1 0-2 6M20 5v6h-6',carpi:'M6 6l12 12M18 6L6 18',arti:'M12 5v14M5 12h14',yukari:'M12 19V5M6 11l6-6 6 6',asagi:'M12 5v14M6 13l6 6 6-6',one:'M5 4h14M12 20V9M7 14l5-5 5 5',arka:'M5 20h14M12 4v11M7 10l5 5 5-5'};
const svg=(n,b=18)=>`<svg viewBox="0 0 24 24" width="${b}" height="${b}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${CIZIM[n]||''}"/></svg>`;
const hataMetni=e=>String(e?.message||e);
const bildir=(m,o)=>{try{global.toast?.(m,o)}catch(_){}};
const hataBildir=e=>{console.error(e);bildir(hataMetni(e),{tur:'hata'})};
/* Küçük soru penceresi. alan verilirse yazılan metin, hayir verilirse true / false / null döner */
function sor(baslik,metin,evet='Tamam',{alan,gizli,hayir}={}){
  return new Promise(ok=>{
    const d=document.createElement('dialog');d.className='ka-tv-dialog';
    d.innerHTML=`<form method="dialog" class="ka-tv-yigin"><h3>${esc(baslik)}</h3>${metin?`<p class="ka-tv-soluk">${esc(metin)}</p>`:''}${alan!=null?`<input class="ka-input" name="a" ${gizli?'type="password"':''} value="${esc(alan)}">`:''}<div class="ka-tv-satir ka-tv-sona"><button class="ka-btn ka-btn--secondary" type="button" data-v>Vazgeç</button>${hayir?`<button class="ka-btn ka-btn--secondary" value="0">${esc(hayir)}</button>`:''}<button class="ka-btn" value="1">${esc(evet)}</button></div></form>`;
    document.body.append(d);$('[data-v]',d).onclick=()=>d.close('');
    d.onclose=()=>{const v=d.returnValue==='1';ok(hayir?(v?true:d.returnValue==='0'?false:null):alan!=null?(v?$('[name=a]',d).value.trim():null):v);d.remove()};d.showModal();$('[name=a]',d)?.select();
  });
}
const dosyaSec=(kabul,cok=false)=>new Promise(ok=>{const i=document.createElement('input');i.type='file';i.accept=kabul;i.multiple=cok;i.onchange=()=>ok([...i.files]);i.oncancel=()=>ok([]);i.click()});
/* Seçilen resmi küçültüp belgeye gömülebilir hâle getirir: {kaynak(data URL),en,boy} */
function resimAl(dosya,enBuyuk=1400){
  return new Promise((ok,no)=>{const u=URL.createObjectURL(dosya),im=new Image();im.onerror=()=>{URL.revokeObjectURL(u);no(new Error(`“${dosya.name}” resim olarak açılamadı.`))};im.onload=()=>{const k=Math.min(1,enBuyuk/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);const jpg=/jpe?g/i.test(dosya.type);ok({kaynak:c.toDataURL(jpg?'image/jpeg':'image/png',.9),en:c.width,boy:c.height})};im.src=u});
}
/* Y.logo: "Okul logosu" nesnesinin kaynağı; sırtlık sayfası verir. tipler: yazı tipi adı → yüklenmiş tip */
const Y={logo:()=>'',tipler:{}};
const yaziTipi=f=>Y.tipler[f]||f;
const MM=72/25.4,yuv=(n,b=100)=>Math.round(n*b)/b;
const FONTLAR=['Inter','Arial','Calibri','Cambria','Times New Roman','Georgia','Verdana','Tahoma','Segoe UI','Trebuchet MS','Comic Sans MS','Courier New','Impact','Segoe Print','Segoe Script'];
const NESNE_AD={metin:'Metin',resim:'Resim',dortgen:'Dikdörtgen',elips:'Elips',cizgi:'Çizgi',kalem:'Kalem',vurgu:'Vurgu',kapat:'Kapatma'};
const VARSAYILAN={metin:{metin:'Metin',font:'Arial',boyut:14,renk:'#1b1812',kalin:false,italik:false,alti:false,hiza:'left',dikey:'orta',yon:'yatay',sigdir:false,aralik:1.2,harfAra:0,arka:''},dortgen:{dolgu:'#dcefe5',cizgi:'#0a734f',kalinlik:1.5,kose:0},elips:{dolgu:'',cizgi:'#c2352f',kalinlik:2},cizgi:{cizgi:'#1b1812',kalinlik:1.5,uc:''},kalem:{cizgi:'#1d3fa8',kalinlik:2},vurgu:{dolgu:'#ffe14d'},kapat:{dolgu:'#ffffff'},resim:{sigma:'contain'}};
const nesneYap=(tur,o)=>({id:kimlik(),tur,x:0,y:0,w:80,h:30,don:0,opak:1,...klon(VARSAYILAN[tur]),...o});

let olcer;
function metinBicim(n,b){return`font:${n.italik?'italic ':''}${n.kalin?(n.font==='Inter'?800:700):400} ${b}px/${n.aralik||1.2} '${String(yaziTipi(n.font)).replace(/['"\\;<>]/g,'')}',Arial,sans-serif;letter-spacing:${(n.harfAra||0)*b/100}px;color:${n.renk};text-align:${n.hiza};${n.alti?'text-decoration:underline;':''}`}
const yonBicim=y=>y==='asagi'?'writing-mode:vertical-rl;':y==='yukari'?'writing-mode:vertical-rl;transform:rotate(180deg);':y==='harf'?'writing-mode:vertical-rl;text-orientation:upright;':'';
/* "Kutuya sığdır": kutuya taşmadan sığan en büyük yazı boyu (üst sınır n.boyut) */
const sigCep=new Map();
function sigdirBoyut(n,m){
  const a=[m,n.w,n.h,n.boyut,n.font,n.kalin,n.italik,n.aralik,n.harfAra,n.yon,document.fonts.status].join('|');if(sigCep.has(a))return sigCep.get(a);
  if(!olcer){olcer=document.createElement('div');olcer.style.cssText='position:fixed;left:-9999px;top:0;visibility:hidden;contain:layout';document.body.append(olcer)}
  olcer.innerHTML=`<div style="display:inline-block"></div>`;const e=olcer.firstChild,dik=n.yon!=='yatay';let lo=1,hi=n.boyut,iyi=1;
  for(let i=0;i<11&&hi-lo>.2||i===0;i++){const b=i===0?hi:(lo+hi)/2;e.style.cssText=`display:block;${metinBicim(n,b)}${dik?`writing-mode:vertical-rl;${n.yon==='harf'?'text-orientation:upright;':''}height:${n.h}px;width:max-content`:`width:${n.w}px;height:max-content`};white-space:pre-wrap;overflow-wrap:normal`;e.textContent=m;
    const tamam=dik?e.offsetWidth<=n.w+.5&&e.scrollHeight<=Math.ceil(n.h)+1:e.offsetHeight<=n.h+.5&&e.scrollWidth<=Math.ceil(n.w)+1;if(tamam){iyi=lo=b;if(i===0)break}else hi=b}
  if(sigCep.size>800)sigCep.clear();sigCep.set(a,iyi);return iyi;
}
/* Sabit genişlik verilmemiş metnin kapladığı alan */
function metinOlc(n){
  if(!olcer)sigdirBoyut({...VARSAYILAN.metin,w:10,h:10},'a');olcer.innerHTML='<div></div>';const e=olcer.firstChild,dik=n.yon!=='yatay';
  e.style.cssText=`${metinBicim(n,n.boyut)}${dik?`writing-mode:vertical-rl;${n.yon==='harf'?'text-orientation:upright;':''}`:''}${n.sabit?(dik?`height:${n.h}px;width:max-content`:`width:${n.w}px`)+';white-space:pre-wrap;overflow-wrap:break-word':'width:max-content;white-space:pre'}`;e.textContent=n.metin||' ';
  const r=e.getBoundingClientRect();return{w:Math.ceil(r.width*10)/10+1,h:Math.ceil(r.height*10)/10};
}
function nesneIc(n,doldur){
  const W=Math.max(n.w,1),H=Math.max(n.h,1),k=n.kalinlik||0,svgAc=`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;left:0;top:0;overflow:visible">`,cz=`stroke="${esc(n.cizgi||'none')}" stroke-width="${n.cizgi?k:0}"`;
  switch(n.tur){
    case'metin':{let m=doldur?doldur(n.metin):n.metin;if(n.buyuk)m=buyuk(m);const b=n.sigdir?sigdirBoyut(n,m):n.boyut;
      return`<div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:${{ust:'flex-start',orta:'center',alt:'flex-end'}[n.dikey]||'center'};${yonBicim(n.yon)}${n.arka?`background:${esc(n.arka)};`:''}"><div data-mt style="${metinBicim(n,b)}white-space:${n.sigdir||n.sabit?'pre-wrap':'pre'};overflow-wrap:${n.sigdir?'normal':'break-word'}">${esc(m)}</div></div>`}
    case'resim':return`<img src="${esc(n.kaynak==='logo'?Y.logo():n.kaynak)}" alt="" draggable="false" style="position:absolute;inset:0;width:100%;height:100%;object-fit:${n.sigma==='fill'?'fill':n.sigma==='cover'?'cover':'contain'}">`;
    case'dortgen':{const i=n.cizgi?k/2:0;return svgAc+`<rect x="${i}" y="${i}" width="${Math.max(0,W-2*i)}" height="${Math.max(0,H-2*i)}" rx="${n.kose||0}" fill="${esc(n.dolgu||'none')}" ${cz}/></svg>`}
    case'elips':{const i=n.cizgi?k/2:0;return svgAc+`<ellipse cx="${W/2}" cy="${H/2}" rx="${Math.max(0,W/2-i)}" ry="${Math.max(0,H/2-i)}" fill="${esc(n.dolgu||'none')}" ${cz}/></svg>`}
    case'cizgi':{const [x1,y1,x2,y2]=n.ters?[0,n.h,n.w,0]:[0,0,n.w,n.h];let ok='';if(n.uc){const [bx,by,tx,ty]=n.uc==='bas'?[x2,y2,x1,y1]:[x1,y1,x2,y2],a=Math.atan2(ty-by,tx-bx),u=6+k*3;ok=`<path d="M${tx+Math.cos(a+2.65)*u} ${ty+Math.sin(a+2.65)*u}L${tx} ${ty}L${tx+Math.cos(a-2.65)*u} ${ty+Math.sin(a-2.65)*u}" fill="none" ${cz} stroke-linecap="round" stroke-linejoin="round"/>`}return svgAc+`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="transparent" stroke-width="${k+8}"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${cz} stroke-linecap="round"/>${ok}</svg>`}
    case'kalem':return svgAc+`<path d="${n.yollar.map(p=>'M'+p.map(([x,y])=>`${yuv(x*n.w)} ${yuv(y*n.h)}`).join('L')).join('')}" fill="none" ${cz} stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    case'vurgu':case'kapat':return`<div style="position:absolute;inset:0;background:${esc(n.dolgu)}"></div>`;
  }return'';
}
const nesneHtml=(n,doldur)=>{if(n.gizli)return'';if(doldur&&n.tur==='metin'&&!doldur(n.metin).trim())return'';return`<div class="ka-tv-nsn" data-id="${esc(n.id)}" style="position:absolute;left:${n.x}px;top:${n.y}px;width:${n.w}px;height:${n.h}px;transform:rotate(${n.don||0}deg);opacity:${n.opak??1};${n.tur==='vurgu'?'mix-blend-mode:multiply;':''}">${nesneIc(n,doldur)}</div>`};

/* Bir ya da çok yapraklı (sayfalı) düzenleme yüzeyi */
/* kaydir: tuval ekrandan büyükse parmak hareketini kaydırmaya çeviren işlev döndürür (seçili olmayan öğe o sırada oynamaz) */
function Tuval({degisti=()=>{},secildi=()=>{},tikla,doldur,kaydir,kilavuz=true}){
  const T={arac:'sec',ayar:{},yapraklar:[],yaprak:null,secili:new Set(),yazi:null};
  let pano=null;
  const bul=(y,id)=>y.nesneler.find(n=>n.id===id),liste=()=>T.yaprak?T.yaprak.nesneler.filter(n=>T.secili.has(n.id)):[];
  const nokta=(y,e)=>{const r=y.dis.getBoundingClientRect(),m=new DOMMatrix(getComputedStyle(y.kat).transform).inverse(),p=m.transformPoint(new DOMPoint(e.clientX-r.left,e.clientY-r.top));return{x:p.x,y:p.y}};
  const oran=y=>{const m=new DOMMatrix(getComputedStyle(y.kat).transform);return Math.hypot(m.a,m.b)||1};
  T.yaprakEkle=(dis,kat,v)=>{const y={dis,kat,...v};kat.classList.add('ka-tv-tkat');kat.innerHTML='<div class="ka-tv-tic"></div><div class="ka-tv-tust"></div>';T.yapraklar.push(y);kat.onpointerdown=e=>bas(y,e);kat.ondblclick=e=>{const n=T.arac==='sec'?altinda(y,e,nokta(y,e))[0]:null;if(n?.tur==='metin'&&!n.kilit)T.yazdir(y,n)};T.ciz(y);return y};
  T.yaprakSil=y=>{T.yapraklar=T.yapraklar.filter(x=>x!==y);if(T.yaprak===y){T.yaprak=null;T.secili.clear()}};
  T.ciz=(y=T.yaprak)=>{if(!y)return;$('.ka-tv-tic',y.kat).innerHTML=y.nesneler.map(n=>nesneHtml(n,doldur&&(m=>doldur(m)||' '))).join('');y.kat.dataset.arac=T.arac;cerceve(y)};
  function cerceve(y,cizgiler=[]){
    const u=$('.ka-tv-tust',y.kat);if(!u)return;const s=T.yaprak===y?liste():[],z=oran(y),k=1/z;
    /* çerçeve katmanı ekran ölçüsünde çizilir (yakınlık geri alınır): çizgiler her yakınlıkta aynı incelikte kalır */
    u.style.cssText=`transform:scale(${k});transform-origin:0 0;right:auto;bottom:auto;width:${z*100}%;height:${z*100}%;--k:1`;
    u.innerHTML=s.map(n=>`<div class="ka-tv-tsec${n.kilit?' ka-tv-kilitli':''}${Math.min(n.w,n.h)<64*k?' ka-tv-ufak':''}" data-id="${esc(n.id)}" style="left:${n.x*z}px;top:${n.y*z}px;width:${n.w*z}px;height:${n.h*z}px;transform:rotate(${n.don||0}deg)">${s.length===1&&!n.kilit&&T.yazi!==n.id?['nw','n','ne','e','se','s','sw','w'].filter(h=>h.length===2||(/[ns]/.test(h)?n.w:n.h)>34*k).map(h=>`<i data-h="${h}"></i>`).join('')+'<i data-h="don"></i>':''}</div>`).join('')+cizgiler.map(([a,v])=>`<b class="ka-tv-tkl" style="${a==='x'?`left:${v*z}px;top:0;bottom:0;border-left`:`top:${v*z}px;left:0;right:0;border-top`}:1px solid #d0267f"></b>`).join('');
  }
  T.cerceve=()=>T.yapraklar.forEach(y=>cerceve(y));
  T.sec=(y,ids=[])=>{const e=T.yaprak;T.yaprak=y;T.secili=new Set(ids);if(e&&e!==y)cerceve(e);if(y)cerceve(y);secildi(liste(),y)};
  T.aracSec=(a,ayar)=>{T.arac=a;if(ayar)T.ayar=ayar;T.yapraklar.forEach(y=>y.kat.dataset.arac=a);if(a!=='sec')T.sec(T.yaprak,[])};
  T.liste=liste;
  const bitir=(etiket)=>{T.ciz();secildi(liste(),T.yaprak);degisti(etiket)};
  T.degis=(o,kalici=true)=>{for(const n of liste()){Object.assign(n,typeof o==='function'?o(n):o);if(n.tur==='metin'&&!n.sigdir&&!('w' in o)&&!('h' in o))boyla(n)}T.ciz();if(kalici){secildi(liste(),T.yaprak);degisti()}};
  const boyla=n=>{if(n.tur!=='metin'||n.sigdir)return;const o=metinOlc(n),dik=n.yon!=='yatay';if(!n.sabit){n.w=o.w;n.h=o.h}else if(dik)n.w=Math.max(n.w,o.w);else n.h=Math.max(n.h,o.h)};T.boyla=boyla;
  T.ekle=(y,n)=>{y.nesneler.push(n);T.sec(y,[n.id]);T.ciz(y);degisti()};
  T.sil=()=>{const s=liste().filter(n=>!n.kilit);if(!s.length)return;T.yaprak.nesneler=T.yaprak.dizi(T.yaprak.nesneler.filter(n=>!s.includes(n)));T.secili.clear();bitir()};
  T.kopyala=()=>{pano=klon(liste())};
  T.yapistir=(y=T.yaprak||T.yapraklar[0])=>{if(!pano?.length||!y)return;const l=pano.map(n=>({...klon(n),id:kimlik(),x:n.x+10,y:n.y+10,kilit:false}));pano=klon(l);y.nesneler.push(...l);T.sec(y,l.map(n=>n.id));T.ciz(y);degisti()};
  T.sirala=yon=>{const a=T.yaprak?.nesneler,s=liste();if(!s.length)return;const o=a.filter(n=>!s.includes(n));let l;if(yon==='one')l=[...o,...s];else if(yon==='arka')l=[...s,...o];else{l=[...a];const ix=s.map(n=>l.indexOf(n)).sort((p,q)=>yon==='ileri'?q-p:p-q);for(const i of ix){const j=i+(yon==='ileri'?1:-1);if(j>=0&&j<l.length&&!s.includes(l[j]))[l[i],l[j]]=[l[j],l[i]]}}T.yaprak.nesneler=T.yaprak.dizi(l);bitir()};
  /* Tek nesne sayfaya, birden çok nesne birbirine göre hizalanır */
  T.hizala=h=>{const s=liste().filter(n=>!n.kilit);if(!s.length)return;const c=s.length>1?{x:Math.min(...s.map(n=>n.x)),y:Math.min(...s.map(n=>n.y)),r:Math.max(...s.map(n=>n.x+n.w)),b:Math.max(...s.map(n=>n.y+n.h))}:{x:0,y:0,r:T.yaprak.en,b:T.yaprak.boy};
    for(const n of s){if(h==='sol')n.x=c.x;if(h==='ortax')n.x=(c.x+c.r-n.w)/2;if(h==='sag')n.x=c.r-n.w;if(h==='ust')n.y=c.y;if(h==='ortay')n.y=(c.y+c.b-n.h)/2;if(h==='alt')n.y=c.b-n.h}bitir()};

  /* ── Yazı düzenleme: nesnenin üstünde yazılır ── */
  T.yazdir=(y,n,yeni=false)=>{
    T.sec(y,[n.id]);T.yazi=n.id;cerceve(y);const e=$(`.ka-tv-tic [data-id="${n.id}"]`,y.kat),m=$('[data-mt]',e);if(!m)return;
    m.textContent=n.metin;try{m.contentEditable='plaintext-only'}catch(_){m.contentEditable='true'}m.style.outline='none';m.style.minWidth='1ch';e.classList.add('ka-tv-yaziliyor');m.focus({preventScroll:true});const r=document.createRange();r.selectNodeContents(m);if(!yeni)r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r);
    const once=n.metin;m.oninput=()=>{n.metin=m.innerText.replace(/\n$/,'');if(!n.sigdir){boyla(n);e.style.width=n.w+'px';e.style.height=n.h+'px'}cerceve(y)};
    m.onpointerdown=x=>x.stopPropagation();m.ondblclick=x=>x.stopPropagation();m.onkeydown=x=>{x.stopPropagation();if(x.key==='Escape'){x.preventDefault();m.blur()}};
    m.onblur=()=>{if(T.yazi!==n.id)return;T.yazi=null;if(!n.metin.trim()&&!n.arka){y.nesneler=y.dizi(y.nesneler.filter(z=>z!==n));T.secili.delete(n.id)}T.ciz(y);secildi(liste(),y);if(yeni||once!==n.metin)degisti()};
  };

  /* Araç açıkken de seçili nesnenin tutamaçları çalışır; yazı araçlarında var olan yazıya tıklamak onu düzenler, sürüklemek taşır */
  const yaziBul=(y,p)=>[...y.nesneler].reverse().find(n=>{if(n.tur!=='metin'||n.kilit||n.gizli)return false;const a=-(n.don||0)*Math.PI/180,x=p.x-n.x-n.w/2,q=p.y-n.y-n.h/2;return Math.abs(x*Math.cos(a)-q*Math.sin(a))<=n.w/2+1&&Math.abs(x*Math.sin(a)+q*Math.cos(a))<=n.h/2+1});
  /* Parmağın altındaki öğeler, üstten alta. İçi boş çerçeve yalnız kenarından tutulur; kilitli öğe başka öğe yoksa seçilir */
  const altinda=(y,e,p)=>{const k=1/oran(y),l=[...new Set(document.elementsFromPoint(e.clientX,e.clientY).map(x=>x.closest('.ka-tv-nsn')).filter(x=>x&&y.kat.contains(x)).map(x=>bul(y,x.dataset.id)))].filter(n=>{if(!n)return false;if(!['dortgen','elips'].includes(n.tur)||n.dolgu)return true;const a=-(n.don||0)*Math.PI/180,x=p.x-n.x-n.w/2,q=p.y-n.y-n.h/2,u=Math.abs(x*Math.cos(a)-q*Math.sin(a)),v=Math.abs(x*Math.sin(a)+q*Math.cos(a)),t=10*k+(n.kalinlik||0);
    if(n.tur==='elips'){const m=Math.hypot(u/(n.w/2||1),v/(n.h/2||1));return Math.abs(m-1)*Math.min(n.w,n.h)/2<t}return u>n.w/2-t||v>n.h/2-t});return[...l.filter(n=>!n.kilit),...l.filter(n=>n.kilit)]};
  function bas(y,e){
    if(e.button!==0||e.pointerType==='touch'&&!e.isPrimary||e.target.closest('.ka-tv-yaziliyor'))return;T.yaziBitti=!!T.yazi;if(document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();
    const p0=nokta(y,e),k=1/oran(y);
    const h=e.target.closest('[data-h]')?.dataset.h,vy=!h&&['metin','degistir'].includes(T.arac)?yaziBul(y,p0):null,alt=h||vy||T.arac!=='sec'?[]:altinda(y,e,p0),tut=T.yaprak===y&&!e.shiftKey?alt.find(n=>T.secili.has(n.id)&&!n.kilit):null,ust=alt[0],id=vy?vy.id:h?e.target.closest('[data-id]')?.dataset.id:(tut||ust)?.id;
    if(T.arac!=='sec'&&!h&&!vy){e.preventDefault();return cizmeye(y,e,p0)}
    const kay=kaydir&&e.pointerType==='touch'&&T.arac==='sec'&&!h&&!tut?kaydir(e):null;
    if(kay){e.preventDefault();e.stopPropagation();let o=false;surukle(e,ev=>{if(!o&&Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<8)return;o=true;kay(ev)},()=>{if(!o)T.sec(y,id?[id]:[])},()=>{});return}
    if(!id){if(T.yaprak)T.sec(y,[]);if(!e.target.closest('.ka-tv-tkat')?.dataset.metinsiz)return;e.preventDefault();return cercevele(y,e,p0)}
    e.preventDefault();e.stopPropagation();const n=bul(y,id);
    if(!T.secili.has(id)||T.yaprak!==y)T.sec(y,e.shiftKey&&T.yaprak===y?[...T.secili,id]:[id]);else if(e.shiftKey&&!h){T.secili.delete(id);T.sec(y,[...T.secili]);return}
    const s=liste().filter(x=>!x.kilit),b=s.map(x=>({...x}));if(!s.length)return;let oynadi=false;
    surukle(e,ev=>{
      const p=nokta(y,ev),dx=p.x-p0.x,dy=p.y-p0.y;if(!oynadi&&Math.hypot(dx,dy)<3*k)return;oynadi=true;let cz=[];
      if(!h){let ax=ev.shiftKey&&Math.abs(dy)>Math.abs(dx)?0:dx,ay=ev.shiftKey&&Math.abs(dx)>=Math.abs(dy)?0:dy;
        if(kilavuz&&!ev.altKey){const c={x:Math.min(...b.map(q=>q.x)),y:Math.min(...b.map(q=>q.y))};c.r=Math.max(...b.map(q=>q.x+q.w));c.b=Math.max(...b.map(q=>q.y+q.h));const o=y.nesneler.filter(q=>!s.includes(q)&&!q.gizli);
          const yp=(d,a,z,h2)=>{let en=6*k,s2=0,v=null;for(const t of h2)for(const u of[a,(a+z)/2,z]){const f=t-(u+d);if(Math.abs(f)<en){en=Math.abs(f);s2=f;v=t}}return[d+s2,v]};
          let v;[ax,v]=yp(ax,c.x,c.r,[0,y.en/2,y.en,...o.flatMap(q=>[q.x,q.x+q.w/2,q.x+q.w])]);if(v!=null)cz.push(['x',v]);[ay,v]=yp(ay,c.y,c.b,[0,y.boy/2,y.boy,...o.flatMap(q=>[q.y,q.y+q.h/2,q.y+q.h])]);if(v!=null)cz.push(['y',v])}
        s.forEach((x,i)=>{x.x=yuv(b[i].x+ax);x.y=yuv(b[i].y+ay)})}
      else if(h==='don'){const c={x:n.x+n.w/2,y:n.y+n.h/2};let a=Math.atan2(p.y-c.y,p.x-c.x)*180/Math.PI+90;a=ev.shiftKey?Math.round(a/15)*15:Math.abs(a-Math.round(a/90)*90)<4?Math.round(a/90)*90:Math.round(a);n.don=((a%360)+360)%360}
      else boyutla(n,b[0],h,dx,dy,ev.shiftKey!==(n.tur==='resim'&&n.sigma!=='fill'));
      T.ciz(y);cerceve(y,cz)},
      ()=>{if(oynadi)bitir();else if(vy)T.yazdir(y,vy);else if(tut&&ust!==tut&&T.secili.size===1)T.sec(y,[ust.id])},()=>{s.forEach((x,i)=>Object.assign(x,b[i]));T.ciz(y)});
  }
  /* Döndürülmüş nesnede de karşı köşe yerinde kalır */
  function boyutla(n,b,h,dx,dy,oranli){
    const a=(b.don||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),lx=dx*c+dy*s,ly=-dx*s+dy*c,az=n.tur==='cizgi'||n.tur==='kalem'?0:3;let w=b.w,q=b.h;
    if(h.includes('e'))w=b.w+lx;if(h.includes('w'))w=b.w-lx;if(h.includes('s'))q=b.h+ly;if(h.includes('n'))q=b.h-ly;w=Math.max(az,w);q=Math.max(az,q);
    if(oranli&&h.length===2&&b.w&&b.h){const o=Math.max(w/b.w,q/b.h);w=b.w*o;q=b.h*o}
    if(n.tur==='metin'&&!n.sigdir){if(h.length===2){const o=Math.max(.1,b.yon==='yatay'?w/b.w:q/b.h);n.boyut=yuv(b.boyut*o,10);n.w=b.w*o;n.h=b.h*o;if(!n.sabit)boyla(n);w=n.w;q=n.h}else{n.sabit=true;n.w=w;n.h=q;const m=metinOlc(n);if(b.yon==='yatay')q=Math.max(q,m.h);else w=Math.max(w,m.w)}}
    const fx=(h.includes('w')?-1:h.includes('e')?1:0)*(w-b.w)/2,fy=(h.includes('n')?-1:h.includes('s')?1:0)*(q-b.h)/2,mx=b.x+b.w/2+fx*c-fy*s,my=b.y+b.h/2+fx*s+fy*c;n.w=yuv(w);n.h=yuv(q);n.x=yuv(mx-w/2);n.y=yuv(my-q/2);
  }
  function surukle(e,oy,bit,iptal){const t=e.pointerId,ikinci=x=>{if(x.pointerId!==t&&x.pointerType==='touch'){birak();iptal?.()}},birak=()=>{window.removeEventListener('pointerdown',ikinci,true);window.removeEventListener('pointermove',m);window.removeEventListener('pointerup',u);window.removeEventListener('pointercancel',u)},m=x=>{if(x.pointerId===t)oy(x)},u=x=>{if(x.pointerId!==t)return;birak();if(x.type==='pointercancel'&&iptal)iptal();else bit(x)};window.addEventListener('pointerdown',ikinci,true);window.addEventListener('pointermove',m);window.addEventListener('pointerup',u);window.addEventListener('pointercancel',u)}
  function cercevele(y,e,p0){let r=null;const k=1/oran(y);surukle(e,ev=>{const p=nokta(y,ev);r={x:Math.min(p.x,p0.x),y:Math.min(p.y,p0.y),w:Math.abs(p.x-p0.x),h:Math.abs(p.y-p0.y)};cerceve(y);$('.ka-tv-tust',y.kat).insertAdjacentHTML('beforeend',`<div class="ka-tv-tcer" style="left:${r.x/k}px;top:${r.y/k}px;width:${r.w/k}px;height:${r.h/k}px"></div>`)},()=>{if(r)T.sec(y,y.nesneler.filter(n=>!n.kilit&&!n.gizli&&n.x<r.x+r.w&&n.x+n.w>r.x&&n.y<r.y+r.h&&n.y+n.h>r.y).map(n=>n.id))})}
  function cizmeye(y,e,p0){
    const a=T.arac,k=1/oran(y);
    if(a==='metin'){const n=nesneYap('metin',{metin:'',dikey:'ust',...T.ayar,x:p0.x,y:p0.y});boyla(n);n.y=yuv(p0.y-n.h/2);n.x=yuv(p0.x);y.nesneler.push(n);T.ciz(y);T.yazdir(y,n,true);return}
    if(tikla?.(a,y,p0,e))return;if(!VARSAYILAN[a])return;
    if(a==='kalem'){const p=[[p0.x,p0.y]],n=nesneYap('kalem',{...T.ayar,yollar:[]});const olc=()=>{const xs=p.map(q=>q[0]),ys=p.map(q=>q[1]);n.x=Math.min(...xs);n.y=Math.min(...ys);n.w=Math.max(.5,Math.max(...xs)-n.x);n.h=Math.max(.5,Math.max(...ys)-n.y);n.yollar=[p.map(q=>[(q[0]-n.x)/n.w,(q[1]-n.y)/n.h])]};
      surukle(e,ev=>{for(const c of ev.getCoalescedEvents?.()||[ev]){const q=nokta(y,c),s=p.at(-1);if(Math.hypot(q.x-s[0],q.y-s[1])>.7*k)p.push([yuv(q.x),yuv(q.y)])}olc();T.ciz(y);$('.ka-tv-tic',y.kat).insertAdjacentHTML('beforeend',nesneHtml(n))},()=>{if(p.length<2)p.push([p0.x+.1,p0.y+.1]);olc();y.nesneler.push(n);T.yaprak=y;T.ciz(y);degisti()},()=>T.ciz(y));return}
    const n=nesneYap(a,{...T.ayar});let var_=false;
    surukle(e,ev=>{const p=nokta(y,ev);let dx=p.x-p0.x,dy=p.y-p0.y;if(ev.shiftKey){if(a==='cizgi'){if(Math.abs(dx)>Math.abs(dy)*2)dy=0;else if(Math.abs(dy)>Math.abs(dx)*2)dx=0;else dy=Math.sign(dy)*Math.abs(dx)}else dy=Math.sign(dy||1)*Math.abs(dx)}
      n.x=yuv(Math.min(p0.x,p0.x+dx));n.y=yuv(Math.min(p0.y,p0.y+dy));n.w=yuv(Math.abs(dx));n.h=yuv(Math.abs(dy));if(a==='cizgi'){n.ters=dx*dy<0;if(T.ayar.uc)n.uc=dx>0||(dx===0&&dy>=0)?'son':'bas'}var_=Math.hypot(dx,dy)>4*k;T.ciz(y);if(var_)$('.ka-tv-tic',y.kat).insertAdjacentHTML('beforeend',nesneHtml(n))},
      ()=>{if(!var_)return;y.nesneler.push(n);T.ciz(y);T.sec(y,[n.id]);degisti()},()=>T.ciz(y));
  }
  /* Klavye: ev sahibi sayfa kendi dinleyicisinden çağırır; işlendiyse true */
  T.tus=e=>{
    if(T.yazi||e.target.closest?.('input,textarea,select,[contenteditable]'))return false;const c=e.ctrlKey||e.metaKey,a=e.key.toLowerCase(),s=liste();
    if(c&&a==='v'){T.yapistir();return true}if(!s.length)return false;
    if(e.key==='Delete'||e.key==='Backspace'){T.sil();return true}if(c&&a==='c'){if(String(getSelection()))return false;T.kopyala();return true}if(c&&a==='x'){T.kopyala();T.sil();return true}if(c&&a==='d'){T.kopyala();T.yapistir();return true}
    if(e.key==='Escape'){T.sec(T.yaprak,[]);return true}const y={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(y){const d=e.shiftKey?10:1;for(const n of s)if(!n.kilit){n.x=yuv(n.x+y[0]*d);n.y=yuv(n.y+y[1]*d)}bitir('ok');return true}return false;
  };
  return T;
}
/* Geri al / yinele: durumun tamamını saklar. Art arda gelen küçük değişiklikler (ok tuşu gibi) tek adım sayılır */
function Gecmis(al,ver,sonra=()=>{}){
  let l=[JSON.stringify(al())],i=0,son='',z=0;
  return{kaydet(e){const s=JSON.stringify(al());if(s===l[i])return;if(e&&e===son&&Date.now()-z<900&&i>0)l[i]=s;else{l=l.slice(Math.max(0,i-79),i+1);l.push(s);i=l.length-1}son=e;z=Date.now();sonra()},geri(){if(i>0){ver(JSON.parse(l[--i]));son='';sonra()}},ileri(){if(i<l.length-1){ver(JSON.parse(l[++i]));son='';sonra()}},sifirla(){l=[JSON.stringify(al())];i=0;sonra()},get geriVar(){return i>0},get ileriVar(){return i<l.length-1}};
}
/* Seçili nesnenin özellikleri: Yazı · Görünüm · Boyut ve yer · Sıra ve hiza.
   Geniş ekranda bölümler alt alta durur, telefonda sekme olur (.ka-tv-ozs). T: tuval, sade: ölçüsüz kısa hâl (PDF) */
const RENKLER=['#1b1812','#ffffff','#7a7a7a','#16294f','#1d5fa8','#0a734f','#dcefe5','#f2b600','#e2711d','#c2352f','#7b3f98'];
const HIZA_CIZIM=[['sol','M4 3v18M8 7h12v4H8zM8 14h7v4H8z','Sola'],['ortax','M12 3v18M5 7h14v4H5zM8 14h8v4H8z','Yatay ortaya'],['sag','M20 3v18M4 7h12v4H4zM9 14h7v4H9z','Sağa'],['ust','M3 4h18M7 8v12h4V8zM14 8v7h4V8z','Üste'],['ortay','M3 12h18M7 5v14h4V5zM14 8v8h4V8z','Dikey ortaya'],['alt','M3 20h18M7 4v12h4V4zM14 9v7h4V9z','Alta']];
function ozellikPaneli(el,T,{olcu=true,sade=false,fontlar=FONTLAR}={}){
  const s=T.liste();if(!s.length){el.innerHTML='';return false}const n=s[0],ayni=s.every(x=>x.tur===n.tur),t=ayni?n.tur:'';
  const dg=(a,v,i,b,on)=>`<button class="ka-tv-d ka-tv-ikon" ${on?'data-acik':''} data-${a}="${v}" title="${b}" aria-label="${b}">${i}</button>`;
  const sec=(a,b,l,v)=>`<label class="ka-tv-alan">${b}<select data-o="${a}">${l.map(([x,y])=>`<option value="${x}" ${x===v?'selected':''}>${y}</option>`).join('')}</select></label>`;
  const renk=(a,b,bos)=>`<div class="ka-tv-alan" role="group" aria-label="${b}">${b}<span class="ka-tv-renkler">${bos?`<button class="ka-tv-renk ka-tv-yok" data-bosr="${a}" title="Yok" aria-label="${b} yok" ${n[a]?'':'aria-pressed="true"'}></button>`:''}<input type="color" data-o="${a}" value="${esc(n[a]||'#ffffff')}" title="Başka renk" aria-label="${b}: başka renk">${RENKLER.map(r=>`<button class="ka-tv-renk" style="--r:${r}" data-rk="${a}" data-v="${r}" aria-label="${b} ${r}" ${n[a]===r?'aria-pressed="true"':''}></button>`).join('')}</span></div>`;
  /* sürgü + sayı: ikisi de aynı alanı değiştirir */
  const kay=(a,b,v,[mn,mx,ad,ust=mx],bir='')=>`<div class="ka-tv-alan" role="group" aria-label="${b}">${b}<span class="ka-tv-kay"><input type="range" data-o="${a}" min="${mn}" max="${mx}" step="${ad}" value="${v}" aria-label="${b}"><input type="number" data-o="${a}" min="${mn}" max="${ust}" step="${ad}" value="${yuv(v,10)}" aria-label="${b}${bir?` (${bir})`:''}">${bir}</span></div>`;
  const adim=(a,b,v,o='')=>`<div class="ka-tv-alan" role="group" aria-label="${b}">${b}<span class="ka-tv-adim"><button class="ka-tv-d ka-tv-ikon" data-adim="-1" aria-label="${b} azalt">${svg('eksi',16)}</button><input type="number" data-o="${a}" value="${yuv(v,10)}" step="0.5" ${o} aria-label="${b}"><button class="ka-tv-d ka-tv-ikon" data-adim="1" aria-label="${b} artır">${svg('arti',16)}</button></span></div>`;
  const cizgili=['dortgen','elips','cizgi','kalem'].includes(t),B=[];
  if(t==='metin')B.push(['yazi','Yazı',`<label class="ka-tv-alan">Yazı<textarea data-o="metin" rows="2">${esc(n.metin)}</textarea></label>${kay('boyut',n.sigdir?'En büyük boy':'Yazı boyu',n.boyut,[2,120,.5,400])}
   <div class="ka-tv-satir" style="gap:2px">${dg('ac','kalin','<b>K</b>','Kalın',n.kalin)}${dg('ac','italik','<i>T</i>','İtalik',n.italik)}${dg('ac','alti','<u>A</u>','Altı çizili',n.alti)}${dg('ac','buyuk','AA','Büyük harf',n.buyuk)}<span class="ka-tv-ayr"></span>${[['left','⇤','Başa'],['center','↔','Ortala'],['right','⇥','Sona']].map(([v,i,b])=>dg('hz',v,i,b,n.hiza===v)).join('')}</div>
   <label class="ka-tv-alan">Yazı tipi<select data-o="font">${[...new Set([...fontlar,n.font])].map(f=>`<option ${f===n.font?'selected':''} style="font-family:'${esc(f)}'">${esc(f)}</option>`).join('')}</select></label>
   ${sade?'':sec('yon','Yazı yönü',[['yatay','Yatay'],['asagi','Yukarıdan aşağı'],['yukari','Aşağıdan yukarı'],['harf','Harfler alt alta']],n.yon)+`<label class="ka-tv-onay"><input type="checkbox" data-o="sigdir" ${n.sigdir?'checked':''}>Kutuya sığdır</label>`}${n.sigdir||n.sabit?sec('dikey','Kutu içindeki yeri',[['ust',n.yon==='yatay'?'Üstte':'Sağda'],['orta','Ortada'],['alt',n.yon==='yatay'?'Altta':'Solda']],n.dikey):''}
   ${kay('aralik','Satır aralığı',n.aralik,[.7,3,.1])}${sade?'':kay('harfAra','Harf arası',n.harfAra||0,[-20,100,1],'%')}`]);
  B.push(['gorunum','Görünüm',`${t==='metin'?renk('renk','Yazı rengi')+renk('arka','Zemin',true):t==='dortgen'||t==='elips'?renk('dolgu','Dolgu',true)+renk('cizgi','Çizgi rengi',true):t==='cizgi'||t==='kalem'?renk('cizgi','Çizgi rengi'):t==='vurgu'||t==='kapat'?renk('dolgu','Renk'):''}
   ${cizgili?kay('kalinlik','Çizgi kalınlığı',n.kalinlik,[0,20,.25,60]):''}${t==='dortgen'?kay('kose','Köşe yuvarlaklığı',n.kose||0,[0,60,1,200]):''}${t==='cizgi'?sec('uc','Ok ucu',[['','Yok'],['bas','Başta'],['son','Sonda']],n.uc||''):''}${t==='resim'?sec('sigma','Kutuya yerleşme',[['contain','Tamamı görünsün'],['cover','Kutuyu doldursun'],['fill','Uzasın']],n.sigma):''}
   ${kay('saydam','Saydamlık',Math.round((1-(n.opak??1))*100),[0,90,5],'%')}`]);
  if(olcu)B.push(['yer','Boyut ve yer',`<div class="ka-tv-satir ka-tv-esit">${adim('wmm','En (mm)',n.w/MM,'min="0"')}${adim('hmm','Boy (mm)',n.h/MM,'min="0"')}</div><div class="ka-tv-satir ka-tv-esit">${adim('xmm','Soldan (mm)',n.x/MM)}${adim('ymm','Üstten (mm)',n.y/MM)}</div>${kay('don','Dönme',n.don||0,[0,359,1],'°')}`]);
  B.push(['sira','Sıra ve hiza',`<div class="ka-tv-sira">${[['ileri','yukari','Öne al'],['geri','asagi','Arkaya al'],['one','one','En öne'],['arka','arka','En arkaya']].map(([v,i,b])=>`<button class="ka-tv-d" data-sr="${v}">${svg(i,17)}${b}</button>`).join('')}</div><div><b class="ka-tv-kucuk">${s.length>1?'Birbirine göre hizala':'Sayfaya göre hizala'}</b><div class="ka-tv-satir" style="gap:2px">${HIZA_CIZIM.map(([v,p,b])=>dg('hiz',v,`<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="${p}"/></svg>`,b)).join('')}</div></div>`]);
  const acik=B.some(b=>b[0]===el.dataset.sekme)?el.dataset.sekme:B[0][0];
  el.innerHTML=`<div class="ka-tv-yigin ka-tv-sik ka-tv-ozl"><div class="ka-tv-ozb"><div class="ka-tv-satir ka-tv-arali"><h2>${s.length>1?s.length+' nesne':NESNE_AD[n.tur]}</h2><span class="ka-tv-satir" style="gap:0">${dg('is','cift',svg('cift',16),'Çoğalt (Ctrl+D)')}${dg('is','kilit',svg('kilit',16),n.kilit?'Kilidi aç':'Kilitle',n.kilit)}${dg('is','sil',svg('sil',16),'Sil (Delete)')}<button class="ka-tv-d ka-tv-ince ka-tv-bitti" data-is="bitti">Bitti</button></span></div>
   <div class="ka-tv-ozs" role="tablist">${B.map(([a,b])=>`<button role="tab" data-sekme="${a}" aria-selected="${a===acik}">${b}</button>`).join('')}</div></div>${B.map(([a,,h])=>`<section class="ka-tv-yigin ka-tv-sik" data-bl="${a}" ${a===acik?'data-acik':''}>${h}</section>`).join('')}</div>`;
  const uygula=(x,kalici)=>{const a=x.dataset.o;let v=x.type==='checkbox'?x.checked:['number','range'].includes(x.type)?Number(x.value):x.value;if(x.type==='number'&&(x.value===''||!isFinite(v)))return;const m=a.match(/^([xywh])mm$/);let o;
    if(x.type==='number'){if(x.min!=='')v=Math.max(Number(x.min),v);if(x.max!=='')v=Math.min(Number(x.max),v)}
    if(m)o=y=>({[m[1]]:yuv(v*MM),...(y.tur==='metin'&&!y.sigdir&&/[wh]/.test(m[1])?{sabit:true}:{})});
    else if(a==='saydam')o={opak:yuv(1-v/100)};
    else if(a==='yon')o=y=>{const d=(y.yon==='yatay')!==(v==='yatay');return{yon:v,...(d&&(y.sigdir||y.sabit)?{x:y.x+(y.w-y.h)/2,y:y.y+(y.h-y.w)/2,w:y.h,h:y.w}:{})}};
    else o={[a]:v};
    if(x.type==='range'||x.type==='number')$$(`[data-o="${a}"]`,el).forEach(z=>{if(z!==x)z.value=v});
    for(const y of T.liste()){Object.assign(y,typeof o==='function'?o(y):o);if(y.tur==='metin'&&!y.sigdir)T.boyla(y)}T.ciz();if(kalici)T.bitti?.(a==='metin'?'metin':'oz-'+a)};
  el.oninput=e=>{if(e.target.dataset.o&&e.target.tagName!=='SELECT'&&e.target.type!=='checkbox')uygula(e.target,true)};el.onchange=e=>{if(e.target.dataset.o){uygula(e.target,true);if(e.target.tagName==='SELECT'||e.target.type==='checkbox'||e.target.type==='color')ozellikPaneli(el,T,{olcu,sade,fontlar})}};
  el.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
    if(d.sekme){el.dataset.sekme=d.sekme;$$('[data-sekme]',el).forEach(x=>x.setAttribute('aria-selected',x===b));$$('[data-bl]',el).forEach(x=>x.toggleAttribute('data-acik',x.dataset.bl===d.sekme));el.scrollTop=0}
    else if(d.adim){const x=$('input',b.parentNode);x.value=yuv(Math.max(x.min===''?-Infinity:Number(x.min),Number(x.value)+Number(d.adim)),10);uygula(x,true)}
    else if(d.rk)T.degis({[d.rk]:d.v});else if(d.ac)T.degis({[d.ac]:!n[d.ac]});else if(d.hz)T.degis({hiza:d.hz});else if(d.bosr)T.degis({[d.bosr]:''});else if(d.hiz)T.hizala(d.hiz);else if(d.sr)T.sirala(d.sr);else if(d.is==='sil')T.sil();else if(d.is==='cift'){T.kopyala();T.yapistir()}else if(d.is==='kilit')T.degis({kilit:!n.kilit});else if(d.is==='bitti')T.sec(T.yaprak,[])};
  return true;
}

Object.assign(Y,{MM,FONTLAR,NESNE_AD,VARSAYILAN,$,$$,esc,kimlik,klon,yuv,buyuk,kucuk,sadeYaz,gecikmeli,svg,bildir,hataBildir,hataMetni,sor,dosyaSec,resimAl,nesneYap,nesneHtml,metinOlc,metinBicim,Tuval,Gecmis,ozellikPaneli});
global.YerlesimMotoru=Y;
})(window);
