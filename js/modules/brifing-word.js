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
const R={mavi:'4472C4',acik:'BDD6EE',gri:'F2F2F2',kirmizi:'C00000',kahve:'833C0B',turuncu:'C55A11',baslik:'0000FF',yesil:'2E7D5B',beyaz:'FFFFFF'};
const GENIS=190,ETIKET=44,NOKTA=5;

/* Öğe metni: <br> ve blok sınırları satır sonudur. */
function metin(el){
 let s='';const gez=n=>{for(const c of n.childNodes){if(c.nodeType===3)s+=c.nodeValue;else if(c.nodeType===1){const t=c.tagName.toLowerCase();if(t==='br')s+='\n';else{if(/^(div|p)$/.test(t)&&s&&!s.endsWith('\n'))s+='\n';gez(c)}}}};
 gez(el);return s.replace(/\u200b/g,'').replace(/\n+$/,'');
}
const kosu=(t,{b,i,sz=21,renk,font}={})=>{const pr=`<w:rPr>${font?`<w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>`:''}${b?'<w:b/><w:bCs/>':''}${i?'<w:i/><w:iCs/>':''}${renk?`<w:color w:val="${renk}"/>`:''}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>`;return String(t).split('\n').map((x,n)=>`<w:r>${pr}${n?'<w:br/>':''}<w:t xml:space="preserve">${xml(x)}</w:t></w:r>`).join('')};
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
 return tabloBas(sutun,{ust,yan:tw(sik?.4:1.2)})+[...t.rows].map(tr=>{
  const bas=!!tr.closest('thead'),cift=tr.classList.contains('brf-cift'),top=tr.classList.contains('brf-top'),h=[...tr.cells];let c=0,s='',boy=0;
  while(c<sutun.length){
   if(acik[c]?.kalan>0){const o=acik[c];s+=hucre(o.w,ince(),{vm:'devam',cs:o.cs,zemin:o.zemin,renk:o.renk});o.kalan--;c+=o.cs;continue}
   const el=h.shift();if(!el)break;
   const cs=el.colSpan||1,rs=el.rowSpan||1,w=sutun.slice(c,c+cs).reduce((a,b)=>a+b,0),dikey=el.classList.contains('brf-dikey'),m=metin(el);
   const zemin=bas?R.mavi:cift?R.acik:'',renk=bas?R.beyaz:R.mavi,b=bas||top||el.classList.contains('brf-b');
   if(dikey&&rs===1)boy=Math.max(boy,...m.split('\n').map(x=>tw(Math.min(32,x.length*1.72+3))));
   s+=hucre(w,par(kosu(m,{b,sz:bas?18:19,renk:bas?R.beyaz:''}),{al:dikey?'left':bas||el.classList.contains('brf-o')?'center':'left'}),{zemin,renk,cs,vm:rs>1?'bas':'',dikey,va:dikey?'center':bas?'bottom':'center'});
   if(rs>1)acik[c]={kalan:rs-1,w,cs,zemin,renk};c+=cs;
  }
  return`<w:tr><w:trPr><w:cantSplit/>${boy?`<w:trHeight w:val="${boy}" w:hRule="atLeast"/>`:''}</w:trPr>${s}</w:tr>`;
 }).join('')+'</w:tbl>';
}
function madde(el,olcek){
 const iki=el.classList.contains('brf-iki'),ic=tw(GENIS-ETIKET-(iki?NOKTA:0)-6),zemin=el.classList.contains('brf-koyu')?R.gri:'',no=metin(el.querySelector('.brf-ad b')),ad=metin(el.querySelector('.brf-ad span'));
 const E={sz:21,b:true,renk:R.kahve};let govde='';
 el.querySelectorAll('.brf-birim').forEach((b,n)=>{[...b.children].forEach((p,j)=>{const once=n&&!j?Math.round(tw(1.4)*olcek*.85):0;
  if(p.matches('table')){if(once)govde+=ince({satir:once,kural:'exact'});govde+=tablo(p,ic-20,olcek)+ince()}
  else if(p.classList.contains('brf-alt'))govde+=par(kosu(metin(p),{sz:20,b:true,i:true,renk:R.kirmizi}),{once,sonra:30,sonraki:true,al:p.classList.contains('brf-alt--orta')?'center':'left'});
  else metin(p).split('\n').forEach((x,i)=>{govde+=par(kosu(x,{sz:21,b:p.classList.contains('brf-b')}),{al:'both',once:i?0:once})})})});
 const pay=Math.round(tw(1.1)*olcek*.88),mar=ic=>ic.replace('<w:vAlign',`<w:tcMar><w:top w:w="${pay}" w:type="dxa"/><w:bottom w:w="${pay}" w:type="dxa"/></w:tcMar><w:vAlign`);
 return`<w:tr><w:trPr><w:cantSplit/></w:trPr>${mar(hucre(tw(ETIKET+3),par(kosu(`${no}\t`,E)+kosu(ad,E),{ek:'<w:tabs><w:tab w:val="left" w:pos="567"/></w:tabs>',ind:'<w:ind w:left="567" w:hanging="454"/>'}),{zemin,va:'top'}))}${iki?mar(hucre(tw(NOKTA),par(kosu(':',E),{al:'center'}),{zemin,va:'top'})):''}${mar(hucre(ic+tw(3),govde||par(''),{zemin,va:'top'}))}</w:tr>`;
}
const sayfaBol=(bas,html)=>{const bol=/<w:p>|<w:tbl>/.exec(html);return bol&&bol[0]==='<w:p>'&&bol.index===0&&bas?html.replace('<w:p><w:pPr>','<w:p><w:pPr>'+'<w:pageBreakBefore/>').replace('<w:pageBreakBefore/><w:keepNext/>','<w:keepNext/><w:pageBreakBefore/>'):bas?ince({sayfa:true})+html:html};
function icerikSayfasi(s,ilk){
 const olcek=parseFloat(s.dataset.olcek)||1;let x='',satir='',iki=false;
 const kapat=()=>{if(!satir)return;const g=iki?[tw(ETIKET+3),tw(NOKTA),tw(GENIS-ETIKET-NOKTA-6)+tw(3)]:[tw(ETIKET+3),tw(GENIS-ETIKET-6)+tw(3)];x+=tabloBas(g,{yan:0})+satir+'</w:tbl>';satir=''};
 for(const el of s.querySelector('.brf-govde').children){
  if(el.classList.contains('brf-madde')){iki=el.classList.contains('brf-iki');satir+=madde(el,olcek);continue}
  kapat();
  if(el.classList.contains('brf-bolum')){const [a,b]=el.children,no=metin(a.querySelector('i')||a);x+=par(kosu(no+' ',{sz:27,b:true})+kosu('BÖLÜM:',{sz:27,b:true,renk:R.baslik}),{al:'center',once:Math.round(80*olcek*.88),sonraki:true})+par(kosu(metin(b),{sz:27,b:true,renk:R.baslik}),{al:'center',sonra:Math.round(110*olcek*.88),sonraki:true})}
  else if(el.classList.contains('brf-imza'))[...el.children].forEach((c,i)=>{x+=par(kosu(metin(c),{sz:22,b:c.classList.contains('brf-b')}),{al:'center',once:i===0?tw(8):i===1?tw(3):i===2?tw(3):0,ind:`<w:ind w:left="${tw(122)}" w:right="${tw(6)}"/>`})});
 }
 kapat();if(/<\/w:tbl>$/.test(x))x+=ince();
 return sayfaBol(!ilk,x);
}
function icindekiler(s,ilk,sect){
 const satirlar=[...s.querySelectorAll('.brf-ics')],b=s.querySelector('.brf-ic-baslik');let x=b?par(kosu(metin(b),{sz:28,b:true,renk:R.baslik}),{al:'center',sonra:160}):'';
 satirlar.forEach((r,i)=>{const bolum=r.classList.contains('brf-ics--bolum'),o={sz:21,b:bolum};x+=par(kosu(`${metin(r.children[0])}\t${metin(r.children[2])}`,o).replace(/\t/,'</w:t><w:tab/><w:t xml:space="preserve">'),{once:bolum?120:0,satir:272,ek:`<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${tw(184)}"/></w:tabs>`,ind:`<w:ind w:left="${tw(bolum?4:8)}"/>`,sect:i===satirlar.length-1?sect:''})});
 return ilk?x:sayfaBol(true,x);
}
function kapak(s,sect){
 const u=[...s.querySelector('.brf-kapak-ust').children].map(metin),M={sz:30,b:true},ort={al:'center'};
 return par(arkaResim('rKapak',10,10.5,190,276)+kosu(u[0],M),{...ort,once:tw(6)})+u.slice(1).map(x=>par(kosu(x,M),ort)).join('')
  +par(resim('rBayrak',36),{...ort,once:tw(8)})+par(`${resim('rMeb',36)}<w:r><w:t xml:space="preserve">                              </w:t></w:r>${resim('rOkul',36)}`,ort)
  +par(kosu(metin(s.querySelector('.brf-kapak-baslik')),{sz:60,b:true,renk:R.kirmizi}),{...ort,once:tw(18)})
  +par(kosu(metin(s.querySelector('.brf-kapak-yil')),{sz:54,b:true}),{...ort,once:tw(30)})
  +par(kosu(metin(s.querySelector('.brf-kapak-alt')),{sz:24,b:true}),{...ort,once:tw(28),sect});
}
function ustBilgi(s){
 const d=[...s.querySelector('.brf-ust>div').children].map(metin),F='Palatino Linotype',g=[tw(24),tw(142),tw(24)];
 return`${BAS}<w:hdr ${NS}>${tabloBas(g)}<w:tr>${[par(resim('rMeb',16),{al:'center'}),d.map((x,i)=>par(kosu(x,{b:true,font:F,sz:i?21:28,renk:i?'':R.kirmizi}),{al:'center'})).join(''),par(resim('rOkul',16),{al:'center'})].map((x,i)=>hucre(g[i],x).replace('<w:vAlign',`<w:tcBorders>${kenar('bottom',R.turuncu,18,'double')}</w:tcBorders><w:vAlign`)).join('')}</w:tr></w:tbl>${ince()}</w:hdr>`;
}
const altBilgi=()=>{const o={sz:24,b:true,i:true,renk:R.beyaz},pr=/<w:rPr>.*?<\/w:rPr>/.exec(kosu('',o))[0],f=t=>`<w:r>${pr}<w:fldChar w:fldCharType="${t}"/></w:r>`;return`${BAS}<w:ftr ${NS}>${tabloBas([tw(144),tw(46)])}<w:tr>${hucre(tw(144),par(''))}${hucre(tw(46),par(kosu('Sayfa ',o)+f('begin')+`<w:r>${pr}<w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>`+f('separate')+kosu('1',o)+f('end'),{al:'center'}),{zemin:R.yesil})}</w:tr></w:tbl>${ince()}</w:ftr>`};
const bolumDuzeni=(tur)=>`<w:sectPr>${tur==='kapak'?'':'<w:headerReference w:type="default" r:id="rUst"/><w:footerReference w:type="default" r:id="rAlt"/>'}<w:type w:val="nextPage"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${tur==='kapak'?tw(20):tw(31)}" w:right="${tw(10)}" w:bottom="${tur==='kapak'?tw(12):tw(17)}" w:left="${tw(10)}" w:header="${tw(10)}" w:footer="${tw(9)}" w:gutter="0"/>${tur==='on'?'<w:pgNumType w:fmt="upperRoman" w:start="2"/>':tur==='ana'?'<w:pgNumType w:fmt="decimal" w:start="1"/>':''}</w:sectPr>`;

/* kok: .brf-sayfa öğelerini içeren DOM. → {document, header, footer} */
function parcalar(kok){
 resimNo=0;const s=[...kok.querySelectorAll('.brf-sayfa')],k=s.find(x=>x.classList.contains('brf-kapak')),on=s.filter(x=>x.classList.contains('brf-onsayfa')),ana=s.filter(x=>x!==k&&!on.includes(x));
 const govde=(k?kapak(k,bolumDuzeni('kapak')):'')+on.map((x,i)=>icindekiler(x,!i,i===on.length-1?bolumDuzeni('on'):'')).join('')+ana.map((x,i)=>icerikSayfasi(x,!i)).join('');
 return{document:`${BAS}<w:document ${NS}><w:body>${govde}${bolumDuzeni('ana')}</w:body></w:document>`,header:ustBilgi(ana[0]||on[0]),footer:altBilgi()};
}
/* resimler: {bayrak,meb,okul,kapak} PNG data URL */
async function paketle(kok,resimler){
 if(typeof global.JSZip==='undefined')await global.AppLoader?.loadScript?.(JSZIP);
 if(typeof global.JSZip==='undefined')throw new Error('Word paketleyici yüklenemedi.');
 const p=parcalar(kok),z=new global.JSZip(),koy=(ad,v,o={})=>z.file(ad,v,{createFolders:false,...o}),T='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const iliski=l=>`${BAS}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${l.map(([id,t,h])=>`<Relationship Id="${id}" Type="${T}/${t}" Target="${h}"/>`).join('')}</Relationships>`;
 const img=[['rBayrak','bayrak'],['rMeb','meb'],['rOkul','okul'],['rKapak','kapak']];
 koy('[Content_Types].xml',`${BAS}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${[['document','document.main'],['styles','styles'],['header1','header'],['footer1','footer']].map(([a,b])=>`<Override PartName="/word/${a}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${b}+xml"/>`).join('')}</Types>`);
 koy('_rels/.rels',iliski([['rId1','officeDocument','word/document.xml']]));koy('word/document.xml',p.document);koy('word/header1.xml',p.header);koy('word/footer1.xml',p.footer);
 koy('word/styles.xml',`${BAS}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="tr-TR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/></w:style></w:styles>`);
 koy('word/_rels/document.xml.rels',iliski([['rStil','styles','styles.xml'],['rUst','header','header1.xml'],['rAlt','footer','footer1.xml'],...img.map(([id,ad])=>[id,'image',`media/${ad}.png`])]));
 koy('word/_rels/header1.xml.rels',iliski(img.slice(1,3).map(([id,ad])=>[id,'image',`media/${ad}.png`])));
 for(const [,ad] of img)koy(`word/media/${ad}.png`,String(resimler[ad]||'').split(',')[1]||'',{base64:true});
 return z.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',compression:'DEFLATE'});
}
global.BrifingWord={metin,parcalar,paketle};
})(window);
