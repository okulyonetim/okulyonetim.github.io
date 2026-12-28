/* Koruk Asistan — Acil Durum Eylem Planı: Word (.docx) çıktısı
 * Sayfalara yerleşmiş planı (.brf-sayfa) gerçek Word belgesine çevirir: yazılar, listeler, tablolar ve şemalar düzenlenebilir kalır; sayfa sonları A4 önizlemeyle aynıdır.
 * Kapak, alt bilgi, renkler ve paketleme brifing-word.js ile ortaktır (BrifingWord.arac).
 */
(function(global){
'use strict';
if(global.AcilPlanWord)return;
const W=global.BrifingWord,A=W?.arac;if(!A)throw new Error('Acil Durum Eylem Planı Word çıktısı için brifing-word.js gerekli.');
const {R,GENIS,tw,kosu,par,ince,resim,hucre,tabloBas}=A,metin=W.metin,KIRMIZI='B42318',PEMBE='FFF1F2',SARI='FFF3CC';
/* <b> parçaları kalın, <br> satır sonu olarak akar → [[metin,kalın]…] */
function kosular(el,o={}){
 const l=[];const gez=(n,b)=>{for(const c of n.childNodes){if(c.nodeType===3)l.push([c.nodeValue,b]);else if(c.nodeType===1){const t=c.tagName.toLowerCase();if(t==='br')l.push(['\n',b]);else gez(c,b||t==='b'||t==='strong')}}};gez(el,!!o.b);
 return l.map(([t,b])=>kosu(t.replace(/[\u200b\u2060]/g,''),{...o,b})).join('');
}
const inden=(sol,as=0)=>`<w:ind w:left="${tw(sol)}"${as?` w:hanging="${tw(as)}"`:''}/>`;
function tablo(t,olcek){
 const en=tw(GENIS)-20,oran=[...t.querySelectorAll('col')].map(c=>parseFloat(c.style.width)||1),top=oran.reduce((a,b)=>a+b,0),g=oran.map(o=>Math.round(en*o/top)),buyuk=t.classList.contains('adp-t--tel')||t.classList.contains('adp-t--ekip'),pay=Math.round(tw(buyuk?1.3:.7)*olcek*.86);
 return tabloBas(g,{ust:pay,yan:tw(1.4)})+[...t.rows].map((tr,y)=>{const bas=!!tr.closest('thead');return`<w:tr><w:trPr><w:cantSplit/></w:trPr>${[...tr.cells].map((h,i)=>hucre(g[i],par(kosular(h,{b:bas||h.classList.contains('brf-b'),sz:bas?19:20,renk:bas?R.yesil:R.yazi}),{al:bas||h.classList.contains('brf-o')?'center':'left',satir:228}),{zemin:bas?R.baslik:tr.classList.contains('brf-cift')?R.zemin:'',renk:R.tablo})).join('')}</w:tr>`}).join('')+'</w:tbl>';
}
/* Şema: ekrandaki koordinatlarla (mm) tek bir çizim grubu. Kutular düzenlenebilir metin kutusu, bağlantılar uçları oklu gerçek çizgidir. */
const {emu}=A,KUTU={'':[R.zemin,R.tablo,R.yazi],soru:[SARI,R.altin,R.yazi],acil:[PEMBE,KIRMIZI,KIRMIZI],bas:[R.yesil,R.yesil,R.beyaz],not:[R.beyaz,R.tablo,R.yazi]};
const NSG='xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"';
let sekilNo=5000;
const mm=(e,k)=>parseFloat(e.style[k])||0,dolgu=r=>r?`<a:solidFill><a:srgbClr val="${r}"/></a:solidFill>`:'<a:noFill/>';
const sekil=(x,y,w,h,geo,ic,{zemin='',renk='',kalin=.3,ok=false,kesik=false,metinli=''}={})=>`<wps:wsp><wps:cNvPr id="${++sekilNo}" name="Şema ${sekilNo}"/>${metinli?'<wps:cNvSpPr txBox="1"/>':'<wps:cNvSpPr/>'}<wps:spPr><a:xfrm><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm>${geo}${dolgu(zemin)}<a:ln${renk?` w="${emu(kalin)}"`:''}>${dolgu(renk)}${kesik?'<a:prstDash val="dash"/>':''}${ok?'<a:tailEnd type="triangle" w="med" len="med"/>':''}</a:ln></wps:spPr>${metinli?`<wps:txbx><w:txbxContent>${metinli}</w:txbxContent></wps:txbx>`:''}<wps:bodyPr rot="0" vert="horz" wrap="${ic==='dar'?'none':'square'}" lIns="${emu(ic==='dar'?0:.5)}" tIns="0" rIns="${emu(ic==='dar'?0:.5)}" bIns="0" anchor="${ic==='dar'?'t':'ctr'}" anchorCtr="0"><a:noAutofit/></wps:bodyPr></wps:wsp>`;
const HAZIR=(ad,v='')=>`<a:prstGeom prst="${ad}"><a:avLst>${v}</a:avLst></a:prstGeom>`;
function cizim(e){
 const svg=e.querySelector('svg'),en=GENIS,boy=mm(e,'height'),l=[];
 for(const c of JSON.parse(svg.getAttribute('data-cizgi')||'[]')){
  /* yatay ve düşey parçalar ayrı çizgidir; ok yalnız son parçanın ucundadır */
  c.n.slice(1).forEach((q,i)=>{const p=c.n[i],x=Math.min(p[0],q[0]),y=Math.min(p[1],q[1]),w=Math.abs(p[0]-q[0]),h=Math.abs(p[1]-q[1]),ters=(q[0]<p[0]?' flipH="1"':'')+(q[1]<p[1]?' flipV="1"':'');l.push(sekil(x,y,w,h,HAZIR('line'),'',{renk:R.yesil,kalin:.4,ok:c.ok&&i===c.n.length-2}).replace('<a:xfrm>',`<a:xfrm${ters}>`))});
 }
 for(const k of e.querySelectorAll('.adp-kutu')){
  const tur=/adp-kutu--(soru|acil|bas|not)/.exec(k.className)?.[1]||'',[zemin,renk,yazi]=KUTU[tur],kucuk=k.classList.contains('adp-kutu--dal'),s=k.querySelector('small'),h=mm(k,'height'),b=tur!=='not';
  const m=par(kosular(k.querySelector('.adp-ic .brf-a'),{b,sz:kucuk?18:20,renk:yazi}),{al:'center',satir:228})+(s?par(kosu(`(${metin(s)})`,{sz:17,b:true,renk:R.yesil}),{al:'center',satir:228}):'');
  l.push(sekil(mm(k,'left'),mm(k,'top'),mm(k,'width'),h,HAZIR('roundRect',`<a:gd name="adj" fmla="val ${Math.round(Math.min(.5,1.2/h)*100000)}"/>`),'',{zemin,renk,kesik:tur==='not',metinli:m}));
 }
 for(const t of e.querySelectorAll('.adp-et'))l.push(sekil(mm(t,'left'),mm(t,'top'),12,3.6,HAZIR('rect'),'dar',{metinli:par(kosu(metin(t),{b:true,sz:17,renk:KIRMIZI}))}));
 const no=++sekilNo;
 return par(`<w:r><mc:AlternateContent ${NSG}><mc:Choice Requires="wpg"><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${emu(en)}" cy="${emu(boy)}"/><wp:docPr id="${no}" name="Şema ${no}"/><a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"><wpg:wgp><wpg:cNvGrpSpPr/><wpg:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emu(en)}" cy="${emu(boy)}"/><a:chOff x="0" y="0"/><a:chExt cx="${emu(en)}" cy="${emu(boy)}"/></a:xfrm></wpg:grpSpPr>${l.join('')}</wpg:wgp></a:graphicData></a:graphic></wp:inline></w:drawing></mc:Choice></mc:AlternateContent></w:r>`);
}
const tabAd=(e,olcek)=>e?par(kosular(e,{b:true,sz:23,renk:R.yesil}),{al:'center',once:Math.round(50*olcek),sonra:50,sonraki:true}):'';
/* resimler: görünen <img> → ilişki kimliği */
function oge(e,olcek,rid){
 const c=e.classList,p=mm=>Math.round(tw(mm)*olcek*.86);
 if(c.contains('brf-bolum')){const no=e.querySelector('.brf-bolum-no'),ad=par(kosular(e.querySelector('.brf-bolum-ad'),{b:true,sz:28,renk:R.yesil}),{ind:inden(4),sonraki:true}),g=no?[tw(18),tw(GENIS-18)]:[tw(GENIS)];return tabloBas(g,{ust:tw(1.6)})+`<w:tr>${no?hucre(g[0],par(kosu(metin(no),{sz:34,b:true,renk:R.beyaz}),{al:'center',sonraki:true}),{zemin:R.yesil}):''}${hucre(g[g.length-1],ad,{zemin:R.zemin})}</w:tr></w:tbl>`+ince({satir:p(1.6)})}
 if(c.contains('adp-h')){const d=c.contains('adp-h2')?2:c.contains('adp-h3')?3:4;return par(kosular(e,{b:true,sz:{2:25,3:23,4:22}[d],renk:d<4?R.yesil:R.yazi}).replace(/(<w:t xml:space="preserve">[\d.]+\.)(<\/w:t>)/,'$1 $2'),{al:c.contains('adp-orta')?'center':'left',once:p({2:2.6,3:2,4:1.4}[d]),sonra:p(.9),sonraki:true,ek:d===2?`<w:pBdr><w:left w:val="single" w:sz="24" w:space="5" w:color="${R.altin}"/></w:pBdr>`:'',ind:d===2?inden(2.4):''})}
 if(c.contains('adp-p'))return par(kosular(e,{renk:R.yazi}),{al:'both',sonra:p(1.5),satir:248});
 if(c.contains('adp-l')){const alt=c.contains('adp-l--alt'),sol=alt?17:metin(e.querySelector('i')).length>4?11:9;return par(kosu(metin(e.querySelector('i')),{b:true,renk:R.yesil})+'<w:r><w:tab/></w:r>'+kosular(e.querySelector('.brf-a'),{renk:R.yazi}),{sonra:p(.8),satir:248,ek:`<w:tabs><w:tab w:val="left" w:pos="${tw(sol)}"/></w:tabs>`,ind:inden(sol,alt?7:sol-1)})}
 if(c.contains('adp-tab'))return tabAd(e.querySelector('.adp-tab-ad'),olcek)+tablo(e.querySelector('table'),olcek)+ince({satir:p(2.4)});
 if(c.contains('adp-sema'))return tabAd(e.querySelector('.adp-tab-ad'),olcek)+cizim(e.querySelector('.adp-cizim'))+ince({satir:p(2.4)});
 if(e.matches('figure')){const i=e.querySelector('img'),[w,h]=c.contains('adp-resim')?[parseFloat(i.style.width),parseFloat(i.style.height)]:c.contains('adp-kroki--tam')?[188,129]:[160,109.7];return par(resim(rid(i.getAttribute('src')),w,h),{al:'center',once:p(1),sonra:p(1.5)})}
 if(c.contains('adp-imza')){
  const k=[...e.children].filter(x=>x.tagName==='DIV'),em=e.querySelector('em'),kisi=(x,w)=>hucre(w,[...x.children].map((y,i)=>par(kosu(metin(y),{b:!i,sz:i?20:22,renk:R.yazi}),{al:'center'})).join(''));
  const orta=(m,o)=>par(kosu(m,{b:true,renk:R.yazi,...o}),{al:'center',once:120,sonra:60});
  return ince({satir:tw(6)})+tabloBas([tw(80),tw(29),tw(80)])+`<w:tr>${kisi(k[0],tw(80))}${hucre(tw(29),ince())}${kisi(k[1],tw(80))}</w:tr></w:tbl>`+ince({satir:tw(8)})+orta(metin(em))+[...k[2].children].map((y,i)=>par(kosu(metin(y),{b:!i,sz:i?20:22,renk:R.yazi}),{al:'center'})).join('');
 }
 return'';
}
function ustBilgi(s){
 const g=[tw(20),tw(122),tw(48)],d=[...s.querySelectorAll('.adp-dok>*')],alt=[tw(26),tw(20)];
 const dok=tabloBas(alt,{yan:tw(.8)})+Array.from({length:d.length/2},(_,i)=>`<w:tr><w:trPr><w:trHeight w:val="${tw(4)}" w:hRule="exact"/></w:trPr>${hucre(alt[0],par(kosu(metin(d[i*2]),{sz:15,renk:R.soluk})),{renk:R.cizgi})}${hucre(alt[1],par(kosu(metin(d[i*2+1]),{b:true,sz:15,renk:R.yazi})),{renk:R.cizgi})}</w:tr>`).join('')+'</w:tbl>'+ince();
 return`${A.BAS}<w:hdr ${A.NS}>${tabloBas(g)}<w:tr><w:trPr><w:trHeight w:val="${tw(18.5)}" w:hRule="exact"/></w:trPr>${hucre(g[0],par(resim('rMeb',16),{al:'center'}))}${hucre(g[1],par(kosu(metin(s.querySelector('.brf-okul')),{b:true,sz:27,renk:R.yesil}),{al:'center'})+par(kosu(metin(s.querySelector('.brf-ust-ad')),{b:true,sz:20,renk:R.soluk,aralik:14}),{al:'center'}))}${hucre(g[2],dok)}</w:tr></w:tbl>${ince()}${tabloBas([tw(65),tw(60),tw(65)])}<w:tr><w:trPr><w:trHeight w:val="45" w:hRule="exact"/></w:trPr>${[R.yesil,R.altin,R.yesil].map((z,i)=>hucre(tw(i===1?60:65),ince(),{zemin:z})).join('')}</w:tr></w:tbl>${ince()}</w:hdr>`;
}
/* Kapak satır yükseklikleri (mm): design-system-base.css .adp-kapak ile aynı. */
const KAPAK={sade:[40,16,62,66,16,60,16],foto:[40,16,26,82,44,14,40,14]};
function kapak(s,sect){
 const foto=s.classList.contains('brf-kapak--foto'),q=x=>s.querySelector(x),o={al:'center'},g=[tw(44),tw(102),tw(44)],okul=q('.brf-okul'),tam=ic=>hucre(tw(190),ic,{cs:3}),yaz=(x,k)=>tam(par(kosu(metin(q(x)),{b:true,...k}),o));
 const h=q('.adp-hazirlayan'),w=[tw(63),tw(64),tw(63)],kisi=tabloBas(w)+`<w:tr>${[...h.querySelectorAll(':scope>div')].map((k,i)=>hucre(w[i],[...k.children].map((x,j)=>par(kosu(metin(x),{b:!j,sz:j?21:24,renk:R.beyaz}),o)).join(''),{va:'top'})).join('')}</w:tr></w:tbl>`+ince();
 const l=[hucre(g[0],par(resim('rBayrak',26),o))+hucre(g[1],[...q('.brf-kapak-ust>div').children].map(x=>par(kosu(metin(x),{b:true,sz:34,renk:R.yazi}),o)).join(''))+hucre(g[2],par(resim('rMeb',26),o)),
  tam(par(kosu(metin(okul),{b:true,sz:Math.floor((parseFloat(okul.style.fontSize)||18)*1.94),renk:R.yesil}),o)),tam(metin(q('.brf-kapak-baslik')).split('\n').map(x=>par(kosu(x,{b:true,sz:foto?80:124,renk:R.yesil}),{...o,satir:foto?840:1220,kural:'exact'})).join('')),
  ...(foto?[tam(ince()),tam(par(resim('rOkul',42),o))]:[tam(par(resim('rOkul',58),o))]),yaz('.brf-kapak-yil',{sz:52,renk:R.beyaz}),tam(par(kosu('HAZIRLAYANLAR',{b:true,sz:25,renk:R.toplam,aralik:16}),{...o,sonra:100})+kisi),yaz('.brf-kapak-alt',{sz:30,renk:R.toplam,aralik:22})];
 return ince().replace('</w:p>',A.arkaResim('rKapak',10,10,190,276)+'</w:p>')+tabloBas(g)+l.map((ic,i)=>`<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${tw(KAPAK[foto?'foto':'sade'][i])}" w:hRule="exact"/></w:trPr>${ic}</w:tr>`).join('')+'</w:tbl>'+ince({sect});
}
/* Üst başlık yalnız bölümün ilk sayfasındadır ("ilk sayfa farklı"); öteki sayfalarda metin üst kenar boşluğundan başlar. */
const bolumDuzeni=t=>t==='kapak'?A.bolumDuzeni(t):A.bolumDuzeni(t).replace('w:type="default" r:id="rUst"','w:type="first" r:id="rUst"').replace('<w:footerReference','<w:footerReference w:type="first" r:id="rAlt"/><w:footerReference').replace(/w:top="\d+"/,`w:top="${tw(10)}"`).replace('</w:sectPr>','<w:titlePg/></w:sectPr>');
async function paketle(kok,resimler){
 const src=[...new Set([...kok.querySelectorAll('.brf-govde img')].map(i=>i.getAttribute('src')).filter(s=>/^data:image\/(png|jpeg);base64,/.test(s)))],r={...resimler},ek=src.map((s,i)=>{r[`gorsel${i}`]=s;return[`rGorsel${i}`,`gorsel${i}`]}),rid=s=>`rGorsel${src.indexOf(s)}`;
 r.kapak=await global.AcilPlanModule.kapakZemini(kok.querySelector('.brf-kapak-foto')?.getAttribute('src')||'');
 return W.paketle(kok,r,{ek,parca:k=>{
  A.sifirla();const s=[...k.querySelectorAll('.brf-sayfa')],kp=s.find(x=>x.classList.contains('brf-kapak')),on=s.filter(x=>x.classList.contains('brf-onsayfa')),ana=s.filter(x=>x!==kp&&!on.includes(x));
  const govde=ana.map((x,i)=>{const olcek=parseFloat(x.dataset.olcek)||1,ic=[...x.querySelector('.brf-govde').children].map(e=>oge(e,olcek,rid)).join('')||ince();return A.sayfaBol(!!i,ic)}).join('');
  return{document:`${A.BAS}<w:document ${A.NS}><w:body>${kapak(kp,bolumDuzeni('kapak'))}${on.map((x,i)=>A.icindekiler(x,!i,i===on.length-1?bolumDuzeni('on'):'').replace(/w:line="26[04]"/g,'w:line="226"')).join('')}${govde}${bolumDuzeni('ana')}</w:body></w:document>`,header:ustBilgi(ana[0]),footer:A.altBilgi()};
 }});
}
global.AcilPlanWord={paketle,oge};
})(window);
