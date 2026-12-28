/* Koruk Asistan — Brifing Dosyası: Word (.docx) çıktısı
 * Ekranda / önizlemede sayfalara yerleşmiş belgeyi (.brf-sayfa) gerçek Word belgesine çevirir: kapak, Roma rakamlı içindekiler, üst bilgi (logolar), alt bilgi (sayfa no), tablolar.
 * Sayfa sonları A4 önizlemeyle aynıdır; satır aralığı her sayfanın data-olcek değerinden gelir. Kaydetme ve kaçış: word-belge.js. Paketleme: JSZip (tembel yüklenir).
 */
(function(global){
'use strict';
if(global.BrifingWord)return;
const JSZIP='assets/vendor/jszip.min.js',BAS='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
const tw=mm=>Math.round(mm*56.6929),emu=mm=>Math.round(mm*36000);
const xml=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u200b]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const R={yesil:'0F5A3C',zemin:'EEF5F0',baslik:'DCE8E0',cizgi:'C5D6CB',tablo:'8AA898',altin:'E0B12F',toplam:'FFF3CC',yazi:'1E2A24',soluk:'5B6B62',beyaz:'FFFFFF'},FONT='Calibri',SIK=224; /* SIK: tablo satır aralığı (kâğıttaki 1,15 yazı boyunun Calibri karşılığı) */
const GENIS=190,ETIKET=49; /* etiket sütunu 47 mm + aralık */
/* Kapak satır yükseklikleri (mm): design-system-base.css .brf-kapak grid-template-rows ile aynı. */
const KAPAK=[40,16,62,66,12,26,12,28,14],KAPAK_FOTO=[40,16,26,82,44,24,12,18,14];

/* Öğe metni: <br> ve blok sınırları satır sonudur. */
function metin(el){
 let s='';const gez=n=>{for(const c of n.childNodes){if(c.nodeType===3)s+=c.nodeValue;else if(c.nodeType===1){const t=c.tagName.toLowerCase();if(t==='br')s+='\n';else{if(/^(div|p)$/.test(t)&&s&&!s.endsWith('\n'))s+='\n';gez(c)}}}};
 gez(el);return s.replace(/\u200b/g,'').replace(/\n+$/,'');
}
const kosu=(t,{b,i,sz=22,renk,aralik}={})=>{const pr=`<w:rPr>${b?'<w:b/><w:bCs/>':''}${i?'<w:i/><w:iCs/>':''}${renk?`<w:color w:val="${renk}"/>`:''}${aralik?`<w:spacing w:val="${aralik}"/>`:''}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>`;return String(t).split('\n').map((x,n)=>`<w:r>${pr}${n?'<w:br/>':''}<w:t xml:space="preserve">${xml(x)}</w:t></w:r>`).join('')};
const par=(ic,{al='left',once=0,sonra=0,satir=240,kural='auto',sayfa=false,ek='',ind='',sect='',sonraki=false}={})=>`<w:p><w:pPr>${sonraki?'<w:keepNext/>':''}${sayfa?'<w:pageBreakBefore/>':''}${ek}<w:spacing w:before="${once}" w:after="${sonra}" w:line="${satir}" w:lineRule="${kural}"/>${ind}<w:jc w:val="${al}"/>${sect}</w:pPr>${ic}</w:p>`;
const ince=(o={})=>par('<w:r><w:rPr><w:sz w:val="2"/></w:rPr></w:r>',{satir:20,kural:'exact',...o});
let resimNo=0;
const resimIc=(rid,w,h)=>`<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${resimNo}" name="Resim ${resimNo}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>`;
const resim=(rid,w,h=w)=>{resimNo++;return`<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${emu(w)}" cy="${emu(h)}"/><wp:docPr id="${resimNo}" name="Resim ${resimNo}"/>${resimIc(rid,w,h)}</wp:inline></w:drawing></w:r>`};
const arkaResim=(rid,x,y,w,h)=>{resimNo++;return`<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="1" behindDoc="1" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>${emu(x)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>${emu(y)}</wp:posOffset></wp:positionV><wp:extent cx="${emu(w)}" cy="${emu(h)}"/><wp:wrapNone/><wp:docPr id="${resimNo}" name="Kapak süsü"/>${resimIc(rid,w,h)}</wp:anchor></w:drawing></w:r>`};
const kenar=(ad,renk,sz=4,val='single')=>`<w:${ad} w:val="${val}" w:sz="${sz}" w:space="0" w:color="${renk}"/>`;
const YONLER=['top','left','bottom','right'];
const hucre=(w,ic,{zemin,renk,cs=1,vm='',dikey=false,va='center'}={})=>`<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${cs>1?`<w:gridSpan w:val="${cs}"/>`:''}${vm==='bas'?'<w:vMerge w:val="restart"/>':vm?'<w:vMerge/>':''}${renk?`<w:tcBorders>${YONLER.map(y=>kenar(y,renk)).join('')}</w:tcBorders>`:''}${zemin?`<w:shd w:val="clear" w:color="auto" w:fill="${zemin}"/>`:''}${dikey?'<w:textDirection w:val="btLr"/>':''}<w:vAlign w:val="${va}"/></w:tcPr>${ic}</w:tc>`;
const tabloBas=(sutun,{ust=0,yan=0}={})=>`<w:tbl><w:tblPr><w:tblW w:w="${sutun.reduce((a,b)=>a+b,0)}" w:type="dxa"/><w:tblInd w:w="0" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="${ust}" w:type="dxa"/><w:left w:w="${yan}" w:type="dxa"/><w:bottom w:w="${ust}" w:type="dxa"/><w:right w:w="${yan}" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${sutun.map(w=>`<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`;

/* HTML tablosu → Word tablosu (birleşik hücreler ve dikey başlıklar korunur). */
function tablo(t,genislik,olcek){
 const oran=[...t.querySelectorAll('col')].map(c=>parseFloat(c.style.width)||0),topla=oran.reduce((a,b)=>a+b,0)||1,sutun=oran.map(o=>Math.round(genislik*o/topla)),sik=t.classList.contains('brf-t--sik');
 const ust=Math.max(4,Math.round(tw(.55)*olcek*.88)),acik=[];
 return tabloBas(sutun,{ust,yan:tw(sik?.4:1.4)})+[...t.rows].map(tr=>{
  const bas=!!tr.closest('thead'),cift=tr.classList.contains('brf-cift'),top=tr.classList.contains('brf-top'),h=[...tr.cells];let c=0,s='',boy=0;
  while(c<sutun.length){
   if(acik[c]?.kalan>0){const o=acik[c];s+=hucre(o.w,ince(),{vm:'devam',cs:o.cs,zemin:o.zemin,renk:o.renk});o.kalan--;c+=o.cs;continue}
   const el=h.shift();if(!el)break;
   const cs=el.colSpan||1,rs=el.rowSpan||1,w=sutun.slice(c,c+cs).reduce((a,b)=>a+b,0),dikey=el.classList.contains('brf-dikey'),m=metin(el);
   const zemin=bas?R.baslik:top?R.toplam:cift?R.zemin:'',renk=R.tablo,b=bas||top||el.classList.contains('brf-b');
   if(dikey&&rs===1)boy=Math.max(boy,...m.split('\n').map(x=>tw(Math.min(32,x.length*1.72+3))));
   s+=hucre(w,par(kosu(m,{b,sz:bas?19:20,renk:bas?R.yesil:R.yazi}),{satir:SIK,al:dikey?'left':bas||el.classList.contains('brf-o')?'center':'left'}),{zemin,renk,cs,vm:rs>1?'bas':'',dikey});
   if(rs>1)acik[c]={kalan:rs-1,w,cs,zemin,renk};c+=cs;
  }
  return`<w:tr><w:trPr><w:cantSplit/>${boy?`<w:trHeight w:val="${boy}" w:hRule="atLeast"/>`:''}</w:trPr>${s}</w:tr>`;
 }).join('')+'</w:tbl>';
}
const altCizgi=x=>x.replace('<w:vAlign',`<w:tcBorders>${kenar('bottom',R.cizgi)}</w:tcBorders><w:vAlign`);
function madde(el,olcek){
 const ic=tw(GENIS-ETIKET),no=metin(el.querySelector('.brf-ad b')),ad=metin(el.querySelector('.brf-ad span'));let govde='';
 el.querySelectorAll('.brf-birim').forEach((b,n)=>{[...b.children].forEach((p,j)=>{const once=n&&!j?Math.round(tw(1.5)*olcek*.85):0;
  if(p.matches('table')){if(once)govde+=ince({satir:once,kural:'exact'});govde+=tablo(p,ic-20,olcek)+ince()}
  else if(p.classList.contains('brf-alt'))govde+=par(kosu(metin(p),{sz:21,b:true,renk:R.yesil}),{once,sonra:40,sonraki:true,ek:`<w:pBdr><w:left w:val="single" w:sz="20" w:space="5" w:color="${R.altin}"/></w:pBdr>`,ind:'<w:ind w:left="140"/>'});
  else metin(p).split('\n').forEach((x,i)=>{govde+=par(kosu(x,{b:p.classList.contains('brf-b'),renk:R.yazi}),{once:i?0:once})})})});
 const pay=Math.round(tw(1.15)*olcek*.88),mar=x=>altCizgi(x).replace('<w:vAlign',`<w:tcMar><w:top w:w="${pay}" w:type="dxa"/><w:bottom w:w="${pay}" w:type="dxa"/></w:tcMar><w:vAlign`);
 return`<w:tr><w:trPr><w:cantSplit/></w:trPr>${mar(hucre(tw(8),par(`<w:r><w:rPr><w:b/><w:color w:val="${R.yesil}"/><w:sz w:val="20"/><w:shd w:val="clear" w:color="auto" w:fill="${R.zemin}"/></w:rPr><w:t xml:space="preserve"> ${xml(no)} </w:t></w:r>`,{al:'center'}),{va:'top'}))}${mar(hucre(tw(ETIKET-8),par(kosu(ad,{b:true,renk:R.yazi}),{satir:234,ind:`<w:ind w:left="60" w:right="${tw(2)}"/>`}),{va:'top'}))}${mar(hucre(ic,govde||par(''),{va:'top'}))}</w:tr>`;
}
const bolumBandi=(el,olcek)=>{const ad=el.querySelector('.brf-bolum-ad'),kucuk=metin(ad.querySelector('small')),buyuk=metin(ad).slice(kucuk.length).trim(),m=60;return tabloBas([tw(18),tw(GENIS-18)],{ust:m})+`<w:tr>${hucre(tw(18),par(kosu(metin(el.querySelector('.brf-bolum-no')),{sz:38,b:true,renk:R.beyaz}),{al:'center',sonraki:true}),{zemin:R.yesil})}${hucre(tw(GENIS-18),par(kosu(kucuk,{sz:18,b:true,renk:R.soluk,aralik:16}),{ind:'<w:ind w:left="227"/>',sonraki:true})+par(kosu(buyuk,{sz:30,b:true,renk:R.yesil}),{ind:'<w:ind w:left="227"/>',sonraki:true}),{zemin:R.zemin})}</w:tr></w:tbl>`+ince({satir:Math.round(tw(1)*olcek*.88)})};
const sayfaBol=(bas,html)=>{const bol=/<w:p>|<w:tbl>/.exec(html);return bol&&bol[0]==='<w:p>'&&bol.index===0&&bas?html.replace('<w:p><w:pPr>','<w:p><w:pPr>'+'<w:pageBreakBefore/>').replace('<w:pageBreakBefore/><w:keepNext/>','<w:keepNext/><w:pageBreakBefore/>'):bas?ince({sayfa:true})+html:html};
/* Özet sayfasının parçaları (brifing-ozet.js): sayı kutuları, yan yana sütunlar, ara başlık, tablo, kısa metin. */
function ozetParca(el,en,olcek){
 const c=el.classList;
 if(el.matches('table'))return tablo(el,en-20,olcek)+ince();
 if(c.contains('brf-kutular')){const k=[...el.children],w=Math.floor(en/k.length);return tabloBas(k.map(()=>w),{ust:80})+`<w:tr>${k.map(x=>hucre(w,par(kosu(metin(x.querySelector('b')),{b:true,sz:44,renk:R.yesil}),{al:'center'})+par(kosu(metin(x.querySelector('span')),{sz:17,b:true,renk:R.soluk}),{al:'center'}),{zemin:R.zemin,renk:R.beyaz})).join('')}</w:tr></w:tbl>`+ince()}
 if(c.contains('brf-iki')){const k=[...el.children],ara=tw(4),w=Math.floor((en-ara)/2);return tabloBas([w,ara,w])+`<w:tr>${hucre(w,ozetIc(k[0],w,olcek),{va:'top'})}${hucre(ara,ince())}${hucre(w,ozetIc(k[1],w,olcek),{va:'top'})}</w:tr></w:tbl>`+ince()}
 if(c.contains('brf-oz-bas'))return par(kosu(metin(el),{sz:24,b:true,renk:R.yesil}),{once:Math.round(120*olcek),sonra:50,sonraki:true,ek:`<w:pBdr><w:left w:val="single" w:sz="24" w:space="5" w:color="${R.altin}"/></w:pBdr>`,ind:'<w:ind w:left="150"/>'});
 if(c.contains('brf-oz-m'))return par(kosu(metin(el.querySelector('b')),{b:true,renk:R.yesil}),{once:Math.round(60*olcek),sonraki:true})+metin(el.querySelector('.brf-metin')).split('\n').map(t=>par(kosu(t,{renk:R.yazi}))).join('');
 if(c.contains('brf-oz-ara'))return ince({satir:120});
 return'';
}
const ozetIc=(k,en,olcek)=>{const h=[...(k?.children||[])].map(x=>ozetParca(x,en,olcek)).join('');return h||par('')};
function icerikSayfasi(s,ilk){
 const olcek=parseFloat(s.dataset.olcek)||1;let x='',satir='';
 const kapat=()=>{if(!satir)return;const g=[tw(8),tw(ETIKET-8),tw(GENIS-ETIKET)];x+=tabloBas(g)+satir+'</w:tbl>';satir=''};
 for(const el of s.querySelector('.brf-govde').children){
  if(el.classList.contains('brf-madde')){satir+=madde(el,olcek);continue}
  kapat();
  if(!el.matches('.brf-bolum,.brf-imza')){x+=ozetParca(el,tw(GENIS),olcek);continue}
  if(el.classList.contains('brf-bolum')){if(x)x+=ince({satir:Math.round(tw(3)*olcek*.88)});x+=bolumBandi(el,olcek)}
  else if(el.classList.contains('brf-imza'))[...el.children].forEach((c,i)=>{x+=par(kosu(metin(c),{sz:23,b:i===0||i===2,renk:R.yazi}),{al:'center',once:i===0?tw(9):i===1?tw(2):i===2?tw(8):0,ek:i?'':`<w:pBdr><w:top w:val="single" w:sz="18" w:space="8" w:color="${R.yesil}"/></w:pBdr>`,ind:`<w:ind w:left="${tw(124)}"/>`})});
 }
 kapat();if(/<\/w:tbl>$/.test(x))x+=ince();
 return sayfaBol(!ilk,x);
}
function icindekiler(s,ilk,sect){
 const satirlar=[...s.querySelectorAll('.brf-ics')],b=s.querySelector('.brf-ic-baslik');let x=b?par(kosu(metin(b),{sz:42,b:true,renk:R.yesil}),{sonra:120}):'';
 satirlar.forEach((r,i)=>{const no=r.querySelector('em'),o=no?{sz:23,b:true,renk:R.yesil}:{sz:21,renk:R.yazi},sayfa=metin(r.querySelector('b'));
  x+=par(kosu(`${no?metin(no)+'\t':''}${metin(r.querySelector('span'))}\t${sayfa}`,o).replace(/\t/g,'</w:t><w:tab/><w:t xml:space="preserve">'),{once:no?90:0,sonra:no?30:0,satir:no?260:264,ek:`${no?`<w:shd w:val="clear" w:color="auto" w:fill="${R.zemin}"/>`:''}<w:tabs>${no?`<w:tab w:val="left" w:pos="${tw(18)}"/>`:''}<w:tab w:val="right"${no?'':' w:leader="dot"'} w:pos="${tw(188)}"/></w:tabs>`,ind:`<w:ind w:left="${tw(no?4:18)}"/>`,sect:i===satirlar.length-1?sect:''})});
 return ilk?x:sayfaBol(true,x);
}
/* Kapak: sabit yükseklikli satırlardan oluşan tablo; süs (ışınlar, yeşil zemin) arkadaki tam sayfa resimdir. */
function kapak(s,sect){
 const foto=s.classList.contains('brf-kapak--foto');
 const u=[...s.querySelector('.brf-kapak-ust>div').children].map(metin),okul=s.querySelector('.brf-okul'),boy=(parseFloat(okul.style.fontSize)||18)*.97,g=[tw(44),tw(102),tw(44)],o={al:'center'},m=(q,x={})=>par(kosu(metin(s.querySelector(q)),{b:true,...x}),o);
 const satir=(h,ic)=>`<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${tw(h)}" w:hRule="exact"/></w:trPr>${ic}</w:tr>`,tam=ic=>hucre(tw(190),ic,{cs:3});
 const ic=[hucre(g[0],par(resim('rBayrak',26),o))+hucre(g[1],u.map(x=>par(kosu(x,{b:true,sz:34,renk:R.yazi}),o)).join(''))+hucre(g[2],par(resim('rMeb',26),o)),
  tam(m('.brf-okul',{sz:Math.floor(boy*2),renk:R.yesil})),tam(metin(s.querySelector('.brf-kapak-baslik')).split('\n').map(x=>par(kosu(x,{b:true,sz:foto?80:124,renk:R.yesil}),{...o,satir:foto?840:1220,kural:'exact'})).join('')),...(foto?[tam(ince()),tam(par(resim('rOkul',42),o))]:[tam(par(resim('rOkul',58),o)),tam(ince())]),
  tam(m('.brf-kapak-yil',{sz:foto?80:96,renk:R.beyaz})),tam(m('.brf-kapak-yazi',{sz:36,renk:R.beyaz,aralik:34})),tam(ince()),tam(m('.brf-kapak-alt',{sz:30,renk:R.toplam,aralik:22}))];
 return ince().replace('</w:p>',arkaResim('rKapak',10,10,190,276)+'</w:p>')+tabloBas(g)+ic.map((x,i)=>satir((foto?KAPAK_FOTO:KAPAK)[i],x)).join('')+'</w:tbl>'+ince({sect});
}
function ustBilgi(s){
 const okul=s.querySelector('.brf-ust .brf-okul'),ad=s.querySelector('.brf-ust-ad'),g=[tw(20),tw(150),tw(20)],boy=(parseFloat(okul.style.fontSize)||14)*.97;
 const h=[par(resim('rMeb',16),{al:'center'}),par(kosu(metin(okul),{b:true,sz:Math.floor(boy*2),renk:R.yesil}),{al:'center'})+par(kosu(metin(ad),{b:true,sz:20,renk:R.soluk,aralik:14}),{al:'center'}),par(resim('rOkul',16),{al:'center'})];
 return`${BAS}<w:hdr ${NS}>${tabloBas(g)}<w:tr><w:trPr><w:trHeight w:val="${tw(18.5)}" w:hRule="exact"/></w:trPr>${h.map((x,i)=>hucre(g[i],x)).join('')}</w:tr></w:tbl>${tabloBas([tw(65),tw(60),tw(65)])}<w:tr><w:trPr><w:trHeight w:val="45" w:hRule="exact"/></w:trPr>${[R.yesil,R.altin,R.yesil].map((z,i)=>hucre(tw(i===1?60:65),ince(),{zemin:z})).join('')}</w:tr></w:tbl>${ince()}</w:hdr>`.replace('</w:tbl><w:tbl>',`</w:tbl>${ince()}<w:tbl>`);
}
const altBilgi=()=>{const o={sz:20,b:true,renk:R.beyaz},pr=/<w:rPr>.*?<\/w:rPr>/.exec(kosu('',o))[0],f=t=>`<w:r>${pr}<w:fldChar w:fldCharType="${t}"/></w:r>`,g=[tw(163),tw(27)];return`${BAS}<w:ftr ${NS}>${tabloBas(g)}<w:tr><w:trPr><w:trHeight w:val="${tw(6)}" w:hRule="exact"/></w:trPr>${hucre(g[0],par('',{ek:`<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="0" w:color="${R.cizgi}"/></w:pBdr>`,satir:60,kural:'exact',ind:`<w:ind w:right="${tw(3)}"/>`}))}${hucre(g[1],par(kosu('Sayfa ',o)+f('begin')+`<w:r>${pr}<w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>`+f('separate')+kosu('1',o)+f('end'),{al:'center'}),{zemin:R.yesil})}</w:tr></w:tbl>${ince()}</w:ftr>`};
const bolumDuzeni=(tur)=>`<w:sectPr>${tur==='kapak'?'':'<w:headerReference w:type="default" r:id="rUst"/><w:footerReference w:type="default" r:id="rAlt"/>'}<w:type w:val="nextPage"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${tur==='kapak'?tw(10):tw(32)}" w:right="${tw(10)}" w:bottom="${tur==='kapak'?tw(8):tw(17)}" w:left="${tw(10)}" w:header="${tw(10)}" w:footer="${tw(9)}" w:gutter="0"/>${tur==='on'?'<w:pgNumType w:fmt="upperRoman" w:start="2"/>':tur==='ana'?'<w:pgNumType w:fmt="decimal" w:start="1"/>':''}</w:sectPr>`;

/* kok: .brf-sayfa öğelerini içeren DOM. → {document, header, footer} */
function parcalar(kok){
 resimNo=0;const s=[...kok.querySelectorAll('.brf-sayfa')],k=s.find(x=>x.classList.contains('brf-kapak')),on=s.filter(x=>x.classList.contains('brf-onsayfa')),ana=s.filter(x=>x!==k&&!on.includes(x));
 const govde=(k?kapak(k,bolumDuzeni('kapak')):'')+on.map((x,i)=>icindekiler(x,!i,i===on.length-1?bolumDuzeni('on'):'')).join('')+ana.map((x,i)=>icerikSayfasi(x,!i)).join('');
 return{document:`${BAS}<w:document ${NS}><w:body>${govde}${bolumDuzeni('ana')}</w:body></w:document>`,header:ustBilgi(ana[0]||on[0]),footer:altBilgi()};
}
/* resimler: {bayrak,meb,okul} PNG, kapak PNG ya da (okul resmi varsa) JPEG data URL · parca/ek: aynı kâğıdı kullanan öteki belgeler (acil-plan-word.js) kendi gövdesini ve ek resimlerini ([[ilişki,ad]…]) verir */
async function paketle(kok,resimler,{parca=parcalar,ek=[]}={}){
 if(typeof global.JSZip==='undefined')await global.AppLoader?.loadScript?.(JSZIP);
 if(typeof global.JSZip==='undefined')throw new Error('Word paketleyici yüklenemedi.');
 const p=parca(kok),z=new global.JSZip(),koy=(ad,v,o={})=>z.file(ad,v,{createFolders:false,...o}),T='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const iliski=l=>`${BAS}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${l.map(([id,t,h])=>`<Relationship Id="${id}" Type="${T}/${t}" Target="${h}"/>`).join('')}</Relationships>`;
 const uz=ad=>/^data:image\/jpeg/.test(resimler[ad]||'')?'jpeg':'png',img=[['rBayrak','bayrak'],['rMeb','meb'],['rOkul','okul'],['rKapak','kapak'],...ek];
 koy('[Content_Types].xml',`${BAS}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>${[['document','document.main'],['styles','styles'],['header1','header'],['footer1','footer']].map(([a,b])=>`<Override PartName="/word/${a}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${b}+xml"/>`).join('')}</Types>`);
 koy('_rels/.rels',iliski([['rId1','officeDocument','word/document.xml']]));koy('word/document.xml',p.document);koy('word/header1.xml',p.header);koy('word/footer1.xml',p.footer);
 koy('word/styles.xml',`${BAS}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:eastAsia="${FONT}" w:cs="${FONT}"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="tr-TR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/></w:style></w:styles>`);
 koy('word/_rels/document.xml.rels',iliski([['rStil','styles','styles.xml'],['rUst','header','header1.xml'],['rAlt','footer','footer1.xml'],...img.map(([id,ad])=>[id,'image',`media/${ad}.${uz(ad)}`])]));
 koy('word/_rels/header1.xml.rels',iliski(img.slice(1,3).map(([id,ad])=>[id,'image',`media/${ad}.${uz(ad)}`])));
 for(const [,ad] of img)koy(`word/media/${ad}.${uz(ad)}`,String(resimler[ad]||'').split(',')[1]||'',{base64:true});
 return z.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',compression:'DEFLATE'});
}
global.BrifingWord={metin,parcalar,paketle,arac:{NS,BAS,R,GENIS,tw,emu,xml,kosu,par,ince,resim,arkaResim,hucre,tabloBas,kapak,ustBilgi,altBilgi,bolumDuzeni,sayfaBol,icindekiler,sifirla:()=>{resimNo=0}}};
})(window);
