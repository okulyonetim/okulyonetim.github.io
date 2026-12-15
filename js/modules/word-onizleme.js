/* Koruk Asistan — Word (.docx) ↔ A4 önizleme
 * · docxHtml: doldurulmuş Word belgesini ReportEngine önizlemesinde gösterilecek HTML'e çevirir (paragraf, yazı biçimi, girinti, numaralı/madde işaretli
 *   satırlar, sekmeler, tablolar: birleşik hücreler, kenarlıklar, gölgelendirme; sayfa sonları; sayfa yönü ve kenar boşlukları).
 *   Uygulamadan gelen değerler (VERI_BAS…VERI_SON ile işaretli) [data-sablon-veri] olur: belge şablonu kaydedilirken kişisel bilgi şablona girmez.
 * · htmlDocx: önizlemede düzenlenmiş HTML'i yeniden Word'e yazar; özgün belgenin sayfa düzeni (A4, yön, kenar boşlukları) ve stilleri korunur.
 * Tarayıcıda ve Node'da aynı kod çalışır (DOM gerekmez). JSZip, ogretmen-dosyasi-core gibi assets/vendor/jszip.min.js'ten tembel yüklenir.
 * Önizleme kâğıdının temel stili: css/design-system-base.css "WORD ÖNİZLEME" (.ka-report .wb-kagit).
 */
(function(global){
'use strict';
if(global.WordOnizleme)return;

const DOCX_TURU='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const JSZIP_YOLU='assets/vendor/jszip.min.js';
/* Uygulamadan doldurulan değer işareti: \uE000ANAHTAR\uE002değer\uE001 (Word'de görünmez; yalnız önizleme için doldurulan kopyada bulunur) */
const VERI_BAS='\uE000',VERI_ARA='\uE002',VERI_SON='\uE001';
/* Çok satırlı değer satır satır işaretlenir (Word'de her satır ayrı metin parçasıdır). */
const isaretle=(anahtar,deger)=>String(deger??'').split('\n').map(s=>s?`${VERI_BAS}${anahtar}${VERI_ARA}${s}${VERI_SON}`:'').join('\n');
const VERI_RE=/\uE000([A-Za-z0-9_:-]+)\uE002([\s\S]*?)\uE001/g;
const veriTemizle=s=>String(s??'').replace(VERI_RE,'$2').replace(/[\uE000-\uE002]/g,'');

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const xmlKac=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const sayi=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
const pt=tw=>`${+(sayi(tw)/20).toFixed(2)}pt`;            // twip → pt
const yuvarla=n=>Math.round(n*100)/100;

/* ── küçük XML okuyucu (OOXML) ── */
const VARLIK={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00A0'};
const coz=s=>String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(m,e)=>{if(e[0]==='#')return String.fromCodePoint(e[1].toLowerCase()==='x'?parseInt(e.slice(2),16):parseInt(e.slice(1),10));return VARLIK[e.toLowerCase()]??m});
function xmlAgaci(xml){
 const kok={ad:'#kok',oz:{},cocuk:[]},yigin=[kok],re=/<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<[?!][^>]*>|([^<]+)/g;let m;
 while((m=re.exec(xml))){
  if(m[5]!==undefined){const ust=yigin[yigin.length-1];if(ust.ad==='w:t'||ust.ad==='w:instrText')ust.metin=(ust.metin||'')+coz(m[5]);continue}
  if(!m[2])continue;
  if(m[1]){if(yigin.length>1)yigin.pop();continue}
  const oz={};(m[3]||'').replace(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,(_,k,a,b)=>{oz[k]=coz(a??b);return''});
  const d={ad:m[2],oz,cocuk:[]};yigin[yigin.length-1].cocuk.push(d);if(!m[4])yigin.push(d);
 }
 return kok;
}
const ilk=(d,ad)=>d?.cocuk?.find(c=>c.ad===ad)||null;
const alt=(d,ad)=>d?.cocuk?.filter(c=>c.ad===ad)||[];
const deger=(d,oz='w:val')=>d?.oz?.[oz];
const acik=d=>!!d&&!/^(0|false|off|none)$/i.test(String(deger(d)??'true'));

/* ── özellikler: pPr / rPr / tcPr → düz nesne; birleştirme: belge varsayılanı → stil zinciri → doğrudan ── */
function kenarOku(d){
 if(!d)return undefined;const v=String(deger(d)||'').toLowerCase();
 if(!v||v==='nil'||v==='none')return null;
 return{w:Math.max(.5,sayi(deger(d,'w:sz'))/8||.5),renk:/^[0-9a-f]{6}$/i.test(deger(d,'w:color')||'')?`#${deger(d,'w:color')}`:'#000',tur:/double/.test(v)?'double':/dash/.test(v)?'dashed':/dot/.test(v)?'dotted':'solid'};
}
function kenarlar(d,adlar){const k={};if(!d)return k;for(const a of adlar){const e=ilk(d,`w:${a}`);if(e)k[a==='start'?'left':a==='end'?'right':a]=kenarOku(e)}return k}
const zemin=d=>{const f=String(deger(d,'w:fill')||'').toLowerCase();return/^[0-9a-f]{6}$/.test(f)&&f!=='ffffff'?`#${f}`:f==='ffffff'?'#fff':''};
function pOku(pPr){
 const p={};if(!pPr)return p;
 const jc=ilk(pPr,'w:jc');if(jc)p.jc=deger(jc);
 const sp=ilk(pPr,'w:spacing');if(sp){if(deger(sp,'w:before')!=null)p.once=sayi(deger(sp,'w:before'));if(deger(sp,'w:after')!=null)p.sonra=sayi(deger(sp,'w:after'));if(deger(sp,'w:line')!=null){p.satir=sayi(deger(sp,'w:line'));p.satirKural=deger(sp,'w:lineRule')||'auto'}}
 const ind=ilk(pPr,'w:ind');if(ind){const g=(a,b)=>deger(ind,a)??deger(ind,b);if(g('w:left','w:start')!=null)p.sol=sayi(g('w:left','w:start'));if(g('w:right','w:end')!=null)p.sag=sayi(g('w:right','w:end'));if(deger(ind,'w:hanging')!=null){p.asili=sayi(deger(ind,'w:hanging'));p.ilk=0}else if(deger(ind,'w:firstLine')!=null){p.ilk=sayi(deger(ind,'w:firstLine'));p.asili=0}}
 if(ilk(pPr,'w:pageBreakBefore'))p.sayfaOnce=acik(ilk(pPr,'w:pageBreakBefore'));
 const bdr=ilk(pPr,'w:pBdr');if(bdr)p.kenar=kenarlar(bdr,['top','left','bottom','right']);
 const shd=ilk(pPr,'w:shd');if(shd)p.zemin=zemin(shd);
 const num=ilk(pPr,'w:numPr');if(num){p.numId=deger(ilk(num,'w:numId'));p.ilvl=sayi(deger(ilk(num,'w:ilvl')))}
 const st=ilk(pPr,'w:pStyle');if(st)p.stil=deger(st);
 return p;
}
function rOku(rPr){
 const r={};if(!rPr)return r;
 for(const [ad,k] of [['w:b','b'],['w:i','i'],['w:strike','s'],['w:dstrike','s'],['w:caps','caps'],['w:smallCaps','kucukBuyuk'],['w:vanish','gizli']]){const e=ilk(rPr,ad);if(e)r[k]=acik(e)}
 const u=ilk(rPr,'w:u');if(u)r.u=acik(u);
 const sz=ilk(rPr,'w:sz');if(sz)r.sz=sayi(deger(sz))/2;
 const f=ilk(rPr,'w:rFonts');if(f){const a=deger(f,'w:ascii')||deger(f,'w:hAnsi'),t=deger(f,'w:asciiTheme')||deger(f,'w:hAnsiTheme');if(a)r.yazi=a;else if(t&&TEMA[/major/i.test(t)?'major':'minor'])r.yazi=TEMA[/major/i.test(t)?'major':'minor'];else if(deger(f,'w:cs'))r.yazi=deger(f,'w:cs')}
 const c=ilk(rPr,'w:color');if(c&&/^[0-9a-f]{6}$/i.test(deger(c)||''))r.renk=`#${deger(c)}`;
 const h=ilk(rPr,'w:highlight');if(h&&deger(h)&&deger(h)!=='none')r.vurgu=deger(h);
 const shd=ilk(rPr,'w:shd');if(shd&&zemin(shd))r.zemin=zemin(shd);
 const v=ilk(rPr,'w:vertAlign');if(v)r.dikey=deger(v);
 const st=ilk(rPr,'w:rStyle');if(st)r.stil=deger(st);
 return r;
}
/* Tema yazı tipleri (word/theme/theme1.xml: başlık = major, gövde = minor); w:asciiTheme bunlara çözülür. Dönüştürme süresince geçerlidir. */
let TEMA={};
function temaOku(xml){const m=/<a:majorFont>[\s\S]*?<a:latin typeface="([^"]*)"/.exec(xml||''),n=/<a:minorFont>[\s\S]*?<a:latin typeface="([^"]*)"/.exec(xml||'');return{major:m?.[1]||'',minor:n?.[1]||''}}
const birlestir=(...l)=>{const o={};for(const x of l)if(x)for(const [k,v] of Object.entries(x))if(v!==undefined){if(k==='kenar'&&o.kenar)o.kenar={...o.kenar,...v};else o[k]=v}return o};

/* styles.xml: belge varsayılanı, paragraf / karakter / tablo stilleri (basedOn zinciri) */
function stilleriOku(xml){
 const kok=xmlAgaci(xml||''),s=ilk(kok,'w:styles'),st={p:{},r:{},t:{}},ham={};
 const dd=ilk(s,'w:docDefaults');
 st.varsayilan={p:pOku(ilk(ilk(dd,'w:pPrDefault'),'w:pPr')),r:rOku(ilk(ilk(dd,'w:rPrDefault'),'w:rPr'))};
 for(const e of alt(s,'w:style')){const id=deger(e,'w:styleId');if(!id)continue;ham[id]={tur:deger(e,'w:type'),temel:deger(ilk(e,'w:basedOn')),p:pOku(ilk(e,'w:pPr')),r:rOku(ilk(e,'w:rPr')),tbl:ilk(e,'w:tblPr'),varsayilan:deger(e,'w:default')==='1'||deger(e,'w:default')==='true'}}
 const zincir=(id,n=0)=>{const e=ham[id];if(!e||n>12)return{p:{},r:{},tbl:null};const u=zincir(e.temel,n+1);return{p:birlestir(u.p,e.p),r:birlestir(u.r,e.r),tbl:e.tbl||u.tbl}};
 for(const [id,e] of Object.entries(ham)){const z=zincir(id);(e.tur==='character'?st.r:e.tur==='table'?st.t:st.p)[id]=z;if(e.varsayilan&&e.tur==='paragraph')st.pVarsayilan=id;if(e.varsayilan&&e.tur==='table')st.tVarsayilan=id}
 return st;
}
/* numbering.xml → numId → düzey → {bicim, metin, sol, asili} */
function numaralariOku(xml){
 const kok=ilk(xmlAgaci(xml||''),'w:numbering'),soyut={},n={};
 for(const a of alt(kok,'w:abstractNum')){const d={};for(const l of alt(a,'w:lvl')){const p=pOku(ilk(l,'w:pPr'));d[sayi(deger(l,'w:ilvl'))]={bicim:deger(ilk(l,'w:numFmt'))||'decimal',metin:deger(ilk(l,'w:lvlText'))??'',bas:sayi(deger(ilk(l,'w:start'))??1)||1,sol:p.sol,asili:p.asili,r:rOku(ilk(l,'w:rPr'))}}soyut[deger(a,'w:abstractNumId')]=d}
 for(const x of alt(kok,'w:num'))n[deger(x,'w:numId')]=soyut[deger(ilk(x,'w:abstractNumId'))]||{};
 return n;
}
const ROMA=[[1000,'m'],[900,'cm'],[500,'d'],[400,'cd'],[100,'c'],[90,'xc'],[50,'l'],[40,'xl'],[10,'x'],[9,'ix'],[5,'v'],[4,'iv'],[1,'i']];
const roma=n=>ROMA.reduce((s,[v,h])=>{while(n>=v){s+=h;n-=v}return s},'');
const harf=n=>{let s='';while(n>0){n--;s=String.fromCharCode(97+n%26)+s;n=Math.floor(n/26)}return s};
function sayiBicim(n,b){
 switch(b){case 'lowerLetter':return harf(n);case 'upperLetter':return harf(n).toUpperCase();case 'lowerRoman':return roma(n);case 'upperRoman':return roma(n).toUpperCase();case 'bullet':return'';case 'none':return'';default:return String(n)}
}

/* ── docx → HTML ── */
function runStil(r,taban){
 const s=[];
 if(r.sz&&r.sz!==taban.sz)s.push(`font-size:${r.sz}pt`);
 if(r.yazi&&r.yazi!==taban.yazi)s.push(`font-family:'${String(r.yazi).replace(/'/g,'')}'`);
 if(r.renk&&!/^#0{6}$/i.test(r.renk)&&r.renk.toLowerCase()!=='#auto')s.push(`color:${r.renk}`);
 if(r.zemin)s.push(`background-color:${r.zemin}`);else if(r.vurgu)s.push(`background-color:${r.vurgu==='yellow'?'#ffff00':r.vurgu==='lightGray'?'#d9d9d9':r.vurgu}`);
 if(r.caps)s.push('text-transform:uppercase');if(r.kucukBuyuk)s.push('font-variant:small-caps');
 return s.join(';');
}
function runSar(icerik,r,taban){
 if(!icerik)return'';
 let h=icerik;const st=runStil(r,taban);
 if(st)h=`<span style="${st}">${h}</span>`;
 if(r.dikey==='superscript')h=`<sup>${h}</sup>`;else if(r.dikey==='subscript')h=`<sub>${h}</sub>`;
 if(r.s)h=`<s>${h}</s>`;if(r.u)h=`<u>${h}</u>`;if(r.i)h=`<i>${h}</i>`;if(r.b)h=`<b>${h}</b>`;
 return h;
}
const veriSpan=h=>h.replace(VERI_RE,(_,k,v)=>`<span data-sablon-veri="${esc(k)}">${v}</span>`);
const kenarCss=(ad,k)=>k===null?`border-${ad}:none`:k?`border-${ad}:${yuvarla(k.w)}pt ${k.tur} ${k.renk}`:'';
const SAYFA_SONU='<div class="wb-sayfa-sonu" data-wb-sayfa style="break-after:page;page-break-after:always"></div>';

function cevirici(paket){
 const {stiller:ST,numaralar:NUM}=paket,taban=birlestir(ST.varsayilan.r,ST.pVarsayilan?ST.p[ST.pVarsayilan]?.r:null);
 const sayaclar={};
 const pStil=id=>ST.p[id||ST.pVarsayilan]||{p:{},r:{}};
 /* paragraf → { html, sayfaSonu: önce/sonra } */
 function paragraf(pd,hucrede){
  const pPr=ilk(pd,'w:pPr'),dogrudan=pOku(pPr),sp=pStil(dogrudan.stil);
  let P=birlestir(ST.varsayilan.p,sp.p,dogrudan);
  const R0=birlestir(ST.varsayilan.r,sp.r,rOku(ilk(pPr,'w:rPr')));
  /* numaralı / madde işaretli satır: önek metni + girinti */
  let onek='',onekR=null;
  if(P.numId&&P.numId!=='0'&&NUM[P.numId]){
   const lv=NUM[P.numId][P.ilvl||0]||{},anahtar=`${P.numId}`,sc=sayaclar[anahtar]||(sayaclar[anahtar]=[]);
   sc[P.ilvl||0]=(sc[P.ilvl||0]??((lv.bas||1)-1))+1;sc.length=(P.ilvl||0)+1;
   onek=lv.bicim==='bullet'?(['-','–','—','*','•','○','▪','■'].includes(lv.metin)?lv.metin:lv.metin==='o'?'◦':'•'):String(lv.metin||'').replace(/%(\d)/g,(_,i)=>{const L=NUM[P.numId][Number(i)-1]||{};return sayiBicim(sc[Number(i)-1]||L.bas||1,L.bicim)});
   onekR=lv.r;
   if(dogrudan.sol==null&&lv.sol!=null)P.sol=lv.sol;if(dogrudan.asili==null&&dogrudan.ilk==null&&lv.asili!=null){P.asili=lv.asili;P.ilk=0}
  }
  const parcalar=[];let sekmeVar=false,sayfaSonu=false;
  const runIsle=(rd)=>{
   const rs=rOku(ilk(rd,'w:rPr')),R=birlestir(R0,rs.stil?ST.r[rs.stil]?.r:null,rs);
   if(R.gizli)return;
   let metin='';
   const bosalt=()=>{if(metin){parcalar.push({tur:'m',h:runSar(veriSpan(esc(metin)),R,taban)});metin=''}};
   for(const c of rd.cocuk){
    if(c.ad==='w:t')metin+=c.metin||'';
    else if(c.ad==='w:tab'||c.ad==='w:ptab'){bosalt();parcalar.push({tur:'tab'});sekmeVar=true}
    else if(c.ad==='w:br'||c.ad==='w:cr'){bosalt();if(deger(c,'w:type')==='page')parcalar.push({tur:'sayfa'});else parcalar.push({tur:'m',h:'<br>'})}
    else if(c.ad==='w:noBreakHyphen')metin+='\u2011';else if(c.ad==='w:softHyphen')metin+='\u00AD';
    else if(c.ad==='w:sym'){const k=parseInt(deger(c,'w:char')||'',16);metin+=k===0xF0B7||k===0xF0A7?'•':''}
   }
   bosalt();
  };
  const gez=d=>{for(const c of d.cocuk){if(c.ad==='w:r')runIsle(c);else if(/^w:(hyperlink|smartTag|ins|fldSimple|customXml|sdt|sdtContent)$/.test(c.ad))gez(c)}};
  gez(pd);
  /* sayfa sonları paragrafı böler */
  const bloklar=[[]];for(const x of parcalar){if(x.tur==='sayfa'){bloklar.push([]);sayfaSonu=true}else bloklar[bloklar.length-1].push(x)}
  const stil=[];
  const sol=P.sol||0,asili=P.asili||0,ilkSatir=P.ilk||0;
  stil.push(`margin:${pt(P.once||0)} ${pt(P.sag||0)} ${pt(P.sonra||0)} ${pt(sol)}`);
  if(asili)stil.push(`text-indent:-${pt(asili)}`);else if(ilkSatir)stil.push(`text-indent:${pt(ilkSatir)}`);
  const jc={center:'center',right:'right',end:'right',both:'justify',distribute:'justify'}[P.jc];if(jc)stil.push(`text-align:${jc}`);
  if(P.satir){if(P.satirKural==='exact'||P.satirKural==='atLeast')stil.push(`line-height:${pt(P.satir)}`);else stil.push(`line-height:${yuvarla(P.satir/240*1.15)}`)}
  else stil.push('line-height:1.15');
  if(R0.sz&&R0.sz!==taban.sz)stil.push(`font-size:${R0.sz}pt`);
  if(P.zemin)stil.push(`background-color:${P.zemin}`);
  if(P.kenar){for(const a of ['top','left','bottom','right']){const c=kenarCss(a,P.kenar[a]);if(c&&P.kenar[a])stil.push(c,`padding-${a}:2pt`)}}
  const pHtml=(liste,ilkBlok)=>{
   const on=ilkBlok&&onek?{tur:'m',h:`<span data-wb-numara>${runSar(esc(onek),birlestir(R0,onekR),taban)}</span>`}:null;   // Word numarası / madde işareti (önizlemede yazı olur)
   const l=on?[on,{tur:'tab'},...liste]:liste;
   let ic='',ilkSekme=true;
   for(const x of l){
    if(x.tur==='tab'){
     if(ilkSekme&&asili){ic=`<span data-wb-tab="h" style="display:inline-block;min-width:${pt(asili)};text-indent:0">${ic}</span>`;ilkSekme=false;continue}
     ilkSekme=false;ic+='<span data-wb-tab="" style="display:inline-block;width:36pt"></span>';continue;
    }
    ic+=x.h;
   }
   return`<p style="${stil.join(';')}">${ic||'<br>'}</p>`;
  };
  const html=bloklar.map((b,i)=>(i?SAYFA_SONU:'')+(b.length||i===0?pHtml(b,i===0):'')).join('');
  return{html:(P.sayfaOnce?SAYFA_SONU:'')+html,sayfaSonu};
 }
 /* tablo */
 function tablo(td){
  const tblPr=ilk(td,'w:tblPr'),stilId=deger(ilk(tblPr,'w:tblStyle'))||ST.tVarsayilan,stilTbl=ST.t[stilId]?.tbl;
  const TB=birlestir(kenarlar(ilk(stilTbl,'w:tblBorders'),['top','left','bottom','right','start','end','insideH','insideV']),kenarlar(ilk(tblPr,'w:tblBorders'),['top','left','bottom','right','start','end','insideH','insideV']));
  const marOku=d=>{const o={};if(!d)return o;for(const a of ['top','left','bottom','right','start','end']){const e=ilk(d,`w:${a}`);if(e)o[a==='start'?'left':a==='end'?'right':a]=sayi(deger(e,'w:w'))}return o};
  const MAR=birlestir({top:0,bottom:0,left:108,right:108},marOku(ilk(stilTbl,'w:tblCellMar')),marOku(ilk(tblPr,'w:tblCellMar')));
  const izgara=alt(ilk(td,'w:tblGrid'),'w:gridCol').map(g=>sayi(deger(g,'w:w')));
  const satirlar=alt(td,'w:tr');
  /* hücreler: ızgara sütunu, yatay/dikey birleşme */
  const tablo=satirlar.map(tr=>{let s=0;return alt(tr,'w:tc').map(tc=>{const tcPr=ilk(tc,'w:tcPr'),span=Math.max(1,sayi(deger(ilk(tcPr,'w:gridSpan')))||1),vm=ilk(tcPr,'w:vMerge');const h={tc,tcPr,sutun:s,span,vm:vm?(deger(vm)==='restart'?'bas':'devam'):'',satirAc:1};s+=span;return h})});
  tablo.forEach((sat,i)=>sat.forEach(h=>{if(h.vm!=='bas')return;for(let j=i+1;j<tablo.length;j++){const a=tablo[j].find(x=>x.sutun===h.sutun);if(a&&a.vm==='devam')h.satirAc++;else break}}));
  const sutunSayisi=Math.max(izgara.length,...tablo.map(s=>s.reduce((a,h)=>a+h.span,0)));
  const genislik=izgara.reduce((a,b)=>a+b,0);
  const ind=sayi(deger(ilk(tblPr,'w:tblInd'),'w:w')),jc=deger(ilk(tblPr,'w:jc'));
  const tStil=[`border-collapse:collapse`,`table-layout:fixed`];
  if(genislik)tStil.push(`width:${pt(genislik)}!important`);
  if(jc==='center')tStil.push('margin-left:auto;margin-right:auto');else if(ind)tStil.push(`margin-left:${pt(ind)}`);
  const cols=izgara.length?`<colgroup>${izgara.map(w=>`<col style="width:${pt(w)}">`).join('')}</colgroup>`:'';
  let html=`<table data-wb-tablo style="${tStil.join(';')}">${cols}<tbody>`;
  tablo.forEach((sat,i)=>{
   const trPr=ilk(satirlar[i],'w:trPr'),yk=ilk(trPr,'w:trHeight');
   html+=`<tr${yk?` style="height:${pt(deger(yk))}"`:''}>`;
   for(const h of sat){
    if(h.vm==='devam')continue;
    const tcPr=h.tcPr,ck=kenarlar(ilk(tcPr,'w:tcBorders'),['top','left','bottom','right','start','end']);
    const sonSatir=i+h.satirAc-1>=tablo.length-1,ilkS=h.sutun===0,sonS=h.sutun+h.span>=sutunSayisi;
    const kenar={top:ck.top!==undefined?ck.top:(i===0?TB.top:TB.insideH),bottom:ck.bottom!==undefined?ck.bottom:(sonSatir?TB.bottom:TB.insideH),left:ck.left!==undefined?ck.left:(ilkS?TB.left:TB.insideV),right:ck.right!==undefined?ck.right:(sonS?TB.right:TB.insideV)};
    const m=birlestir(MAR,marOku(ilk(tcPr,'w:tcMar')));
    const st=['top','right','bottom','left'].map(a=>kenarCss(a,kenar[a])||`border-${a}:none`);
    st.push(`padding:${pt(m.top)} ${pt(m.right)} ${pt(m.bottom)} ${pt(m.left)}`);
    const va=deger(ilk(tcPr,'w:vAlign'));st.push(`vertical-align:${va==='center'?'middle':va==='bottom'?'bottom':'top'}`);
    const z=zemin(ilk(tcPr,'w:shd'));if(z)st.push(`background-color:${z}`);
    const w=izgara.slice(h.sutun,h.sutun+h.span).reduce((a,b)=>a+b,0)||sayi(deger(ilk(tcPr,'w:tcW'),'w:w'));
    if(w)st.push(`width:${pt(w)}`);
    /* !important: rapor kâğıdının genel tablo kuralları (ReportEngine: kenarlık, dolgu, zebra satır) Word'deki hücre biçimini ezmesin */
    html+=`<td${h.span>1?` colspan="${h.span}"`:''}${h.satirAc>1?` rowspan="${h.satirAc}"`:''} style="${st.map(x=>`${x}!important`).join(';')}">${govde(h.tc,true)}</td>`;
   }
   html+='</tr>';
  });
  return html+'</tbody></table>';
 }
 function govde(d,hucrede){
  let h='';
  for(const c of d.cocuk){
   if(c.ad==='w:p')h+=paragraf(c,hucrede).html;
   else if(c.ad==='w:tbl')h+=tablo(c);
   else if(c.ad==='w:sdt'){const ic=ilk(c,'w:sdtContent');if(ic)h+=govde(ic,hucrede)}
  }
  return h;
 }
 return{govde,taban};
}

async function jszip(){
 if(typeof global.JSZip!=='undefined')return global.JSZip;
 if(!global.AppLoader?.loadScript)throw new Error('Word paketleyici yüklenemedi.');
 await global.AppLoader.loadScript(JSZIP_YOLU);
 if(typeof global.JSZip==='undefined')throw new Error('Word paketleyici yüklenemedi.');
 return global.JSZip;
}
const paketAc=async tampon=>{const Z=await jszip();if(tampon instanceof Blob||(typeof Blob!=='undefined'&&tampon?.arrayBuffer&&!(tampon instanceof ArrayBuffer)))tampon=await tampon.arrayBuffer();try{return await Z.loadAsync(tampon)}catch(_){throw new Error('Geçerli bir Word (.docx) belgesi değil.')}};
const dosyaMetni=async(z,ad)=>z.file(ad)?z.file(ad).async('string'):'';

/* Sayfa düzeni (son bölüm): { yatay, kenarMm: {ust, alt, sol, sag} } */
function sayfaDuzeni(body){
 const sect=[...body.cocuk].reverse().find(c=>c.ad==='w:sectPr')||null,sz=ilk(sect,'w:pgSz'),mar=ilk(sect,'w:pgMar');
 const w=sayi(deger(sz,'w:w'))||11906,h=sayi(deger(sz,'w:h'))||16838,mm=tw=>yuvarla(sayi(tw)/56.6929);
 return{yatay:deger(sz,'w:orient')==='landscape'||w>h,kenarMm:{ust:mm(deger(mar,'w:top')??1134),alt:mm(deger(mar,'w:bottom')??1134),sol:mm(deger(mar,'w:left')??1134),sag:mm(deger(mar,'w:right')??1134)}};
}
/* Word belgesi (ArrayBuffer | Blob) → { html, yatay, kenarMm, kenarBosluk } — html kâğıt içeriğidir (ReportEngine.printReport gövdesi). */
async function docxHtml(tampon){
 const z=await paketAc(tampon);
 const xml=await dosyaMetni(z,'word/document.xml');if(!xml)throw new Error('Word belgesi okunamadı.');
 TEMA=temaOku(await dosyaMetni(z,'word/theme/theme1.xml'));
 const paket={stiller:stilleriOku(await dosyaMetni(z,'word/styles.xml')),numaralar:numaralariOku(await dosyaMetni(z,'word/numbering.xml'))};
 const kok=xmlAgaci(xml),body=ilk(ilk(kok,'w:document'),'w:body');if(!body)throw new Error('Word belgesi okunamadı.');
 const c=cevirici(paket),duzen=sayfaDuzeni(body),t=c.taban;
 const kok_stil=[`font-family:'${String(t.yazi||'Times New Roman').replace(/'/g,'')}',serif`,`font-size:${t.sz||11}pt`];
 const html=`<div class="wb-kagit" data-wb-kagit style="${kok_stil.join(';')}">${c.govde(body,false)}</div>`.replace(/\uE000[A-Za-z0-9_:-]+\uE002/g,'').replace(/[\uE000-\uE002]/g,'');
 /* Önizleme ve yazdırma tek kenar boşluğu kullanır: sol/sağ kenara göre (satırlar Word'deki genişlikte kırılır), 3–20 mm */
 const k=duzen.kenarMm,kenarBosluk=Math.max(3,Math.min(20,Math.min(k.sol,k.sag)));
 return{html,yatay:duzen.yatay,kenarMm:k,kenarBosluk};
}

/* ── HTML → Word ──
 * Küçük HTML okuyucu: tarayıcının outerHTML çıktısı (etiketler kapalı) için yeterli. */
const BOS_ETIKET=new Set(['br','img','hr','input','meta','link','col','wbr','source','area','base']);
function htmlAgaci(html){
 const kok={ad:'#kok',oz:{},cocuk:[]},yigin=[kok],re=/<!--[\s\S]*?-->|<![^>]*>|<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>|([^<]+)/g;let m;
 while((m=re.exec(html))){
  if(m[5]!==undefined){yigin[yigin.length-1].cocuk.push({ad:'#metin',metin:coz(m[5])});continue}
  if(!m[2])continue;
  const ad=m[2].toLowerCase();
  if(m[1]){for(let i=yigin.length-1;i>0;i--)if(yigin[i].ad===ad){yigin.length=i;break}continue}
  const oz={};(m[3]||'').replace(/([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g,(_,k,a,b,c)=>{oz[k.toLowerCase()]=coz(a??b??c??'');return''});
  const d={ad,oz,cocuk:[]};yigin[yigin.length-1].cocuk.push(d);
  if(!m[4]&&!BOS_ETIKET.has(ad))yigin.push(d);
 }
 return kok;
}
const stilOku=s=>{const o={};String(s||'').split(';').forEach(x=>{const i=x.indexOf(':');if(i>0)o[x.slice(0,i).trim().toLowerCase()]=x.slice(i+1).replace(/!\s*important\s*$/i,'').trim()});return o};
/* CSS uzunluğu → twip (pt, px, mm, cm, in, em≈11pt) */
function twip(v,em=11){
 const m=/^(-?[\d.]+)\s*(pt|px|mm|cm|in|em|rem|%)?$/.exec(String(v||'').trim());if(!m)return null;const n=parseFloat(m[1]);
 switch(m[2]){case 'px':return Math.round(n*15);case 'mm':return Math.round(n*56.6929);case 'cm':return Math.round(n*566.929);case 'in':return Math.round(n*1440);case 'em':case 'rem':return Math.round(n*em*20);case '%':return null;default:return Math.round(n*20)}
}
const ptDegeri=(v,em)=>{const t=twip(v,em);return t==null?null:t/20};
const FONT_BOYUT={1:8,2:10,3:12,4:13.5,5:18,6:24,7:36,'xx-small':7,'x-small':7.5,small:10,medium:12,large:13.5,'x-large':18,'xx-large':24,'xxx-large':36};
function renkHex(v){
 const s=String(v||'').trim().toLowerCase();if(!s||s==='transparent'||s==='inherit'||s==='initial')return'';
 let m=/^#([0-9a-f]{3})$/.exec(s);if(m)return m[1].split('').map(c=>c+c).join('').toUpperCase();
 m=/^#([0-9a-f]{6})$/.exec(s);if(m)return m[1].toUpperCase();
 m=/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/.exec(s);if(m){if(m[4]!==undefined&&Number(m[4])===0)return'';return[m[1],m[2],m[3]].map(x=>Number(x).toString(16).padStart(2,'0')).join('').toUpperCase()}
 const ad={black:'000000',white:'FFFFFF',red:'FF0000',blue:'0000FF',green:'008000',yellow:'FFFF00',gray:'808080',grey:'808080',silver:'C0C0C0',navy:'000080',maroon:'800000'}[s];return ad||'';
}
function kenarCssOku(v){
 const s=String(v||'').trim().toLowerCase();if(!s||/^(0|0px|0pt)$/.test(s)||/\b(none|hidden)\b/.test(s))return null;
 const w=/(-?[\d.]+(?:pt|px|mm)?)/.exec(s),genis=w?ptDegeri(/[a-z]$/.test(w[1])?w[1]:w[1]+'px'):.5;
 if(!genis||genis<=0)return null;
 const renk=renkHex((/#[0-9a-f]{3,6}|rgba?\([^)]*\)|\b(black|white|red|blue|green|gray|grey|silver)\b/.exec(s)||[])[0])||'000000';
 return{sz:Math.max(2,Math.min(96,Math.round(genis*8))),val:/double/.test(s)?'double':/dashed/.test(s)?'dashed':/dotted/.test(s)?'dotted':'single',renk};
}
const kenarXml=(ad,k)=>k?`<w:${ad} w:val="${k.val}" w:sz="${k.sz}" w:space="0" w:color="${k.renk}"/>`:`<w:${ad} w:val="nil"/>`;
const BLOK=new Set(['p','div','h1','h2','h3','h4','h5','h6','ul','ol','li','table','blockquote','section','article','header','footer','main','dl','dt','dd','pre','figure','figcaption','address','hr']);
const ATLA=new Set(['script','style','head','title','colgroup','select','button','svg','template','noscript','input','textarea']);
const sayfaKirMi=d=>d.oz?.['data-wb-sayfa']!==undefined||/\bwb-sayfa-sonu\b/.test(d.oz?.class||'')||/(^|;)\s*(page-)?break-after\s*:\s*(page|always)/.test(d.oz?.style||'');

function htmlCevirici(taban){
 const varsayilanSz=taban.sz||11;
 /* satır içi biçim → w:rPr */
 function rPrXml(f){
  let x='';
  if(f.yazi)x+=`<w:rFonts w:ascii="${xmlKac(f.yazi)}" w:hAnsi="${xmlKac(f.yazi)}" w:cs="${xmlKac(f.yazi)}"/>`;
  if(f.b)x+='<w:b/><w:bCs/>';if(f.i)x+='<w:i/><w:iCs/>';if(f.s)x+='<w:strike/>';if(f.caps)x+='<w:caps/>';
  if(f.renk&&f.renk!=='000000')x+=`<w:color w:val="${f.renk}"/>`;
  if(f.sz){const h=Math.round(f.sz*2);x+=`<w:sz w:val="${h}"/><w:szCs w:val="${h}"/>`}
  if(f.u)x+='<w:u w:val="single"/>';
  if(f.zemin)x+=`<w:shd w:val="clear" w:color="auto" w:fill="${f.zemin}"/>`;
  if(f.dikey)x+=`<w:vertAlign w:val="${f.dikey}"/>`;
  return x?`<w:rPr>${x}</w:rPr>`:'';
 }
 const metinRun=(t,f)=>t?`<w:r>${rPrXml(f)}<w:t xml:space="preserve">${xmlKac(t)}</w:t></w:r>`:'';
 function bicimGuncelle(d,f){
  const g={...f},st=stilOku(d.oz?.style);
  switch(d.ad){case 'b':case 'strong':g.b=true;break;case 'i':case 'em':case 'cite':g.i=true;break;case 'u':case 'ins':g.u=true;break;case 's':case 'strike':case 'del':g.s=true;break;case 'sup':g.dikey='superscript';break;case 'sub':g.dikey='subscript';break;
   case 'font':if(d.oz.face)g.yazi=d.oz.face.split(',')[0].replace(/["']/g,'').trim();if(d.oz.size&&FONT_BOYUT[d.oz.size])g.sz=FONT_BOYUT[d.oz.size];if(d.oz.color)g.renk=renkHex(d.oz.color)||g.renk;break;
   case 'h1':g.b=true;g.sz=16;break;case 'h2':g.b=true;g.sz=14;break;case 'h3':g.b=true;g.sz=12;break;case 'h4':case 'h5':case 'h6':g.b=true;break;case 'th':g.b=true;break;}
  if(st['font-weight']){const w=st['font-weight'];g.b=w==='bold'||w==='bolder'||Number(w)>=600}
  if(st['font-style'])g.i=/italic|oblique/.test(st['font-style']);
  const td=st['text-decoration']||st['text-decoration-line'];if(td!==undefined){g.u=/underline/.test(td);g.s=/line-through/.test(td)}
  if(st['font-size']){const v=st['font-size'];const p=FONT_BOYUT[v]??ptDegeri(v,g.sz||varsayilanSz);if(p)g.sz=p}
  if(st['font-family'])g.yazi=st['font-family'].split(',')[0].replace(/["']/g,'').trim();
  if(st.color)g.renk=renkHex(st.color)||g.renk;
  const bg=st['background-color']||st.background;if(bg!==undefined&&d.ad!=='td'&&d.ad!=='th'&&d.ad!=='table'&&d.ad!=='tr'&&d.ad!=='p'&&d.ad!=='div')g.zemin=renkHex(bg);
  if(st['text-transform'])g.caps=st['text-transform']==='uppercase';
  if(st['vertical-align']==='super')g.dikey='superscript';else if(st['vertical-align']==='sub')g.dikey='subscript';
  return g;
 }
 /* paragraf biçimi (blok öğe stili) */
 function pBicim(d,ust={}){
  const st=stilOku(d.oz?.style),p={...ust};
  if(d.oz?.align)p.jc=d.oz.align;
  if(st['text-align'])p.jc=st['text-align'];
  const kisa=st.margin?String(st.margin).split(/\s+/):null,m=i=>kisa?kisa[kisa.length===1?0:kisa.length===2?i%2:kisa.length===3?(i===3?1:i):i]:undefined;
  const ust_=st['margin-top']??m(0),sag=st['margin-right']??m(1),alt_=st['margin-bottom']??m(2),sol=st['margin-left']??m(3);
  if(ust_!==undefined)p.once=Math.max(0,twip(ust_)??0);if(alt_!==undefined)p.sonra=Math.max(0,twip(alt_)??0);
  if(sol!==undefined)p.sol=Math.max(0,twip(sol)??0);if(sag!==undefined)p.sag=Math.max(0,twip(sag)??0);
  if(st['padding-left']&&d.ad!=='td')p.sol=(p.sol||0)+(twip(st['padding-left'])||0);
  if(st['text-indent']!==undefined){const t=twip(st['text-indent'])||0;if(t<0){p.asili=-t;p.ilk=0}else{p.ilk=t;p.asili=0}}
  if(st['line-height']){const v=st['line-height'];if(/^[\d.]+$/.test(v))p.satir={line:Math.round(parseFloat(v)/1.15*240),kural:'auto'};else if(/%$/.test(v))p.satir={line:Math.round(parseFloat(v)/100/1.15*240),kural:'auto'};else{const t=twip(v);if(t)p.satir={line:t,kural:'exact'}}}
  if(/(^|;)\s*(page-)?break-before\s*:\s*(page|always)/.test(d.oz?.style||''))p.sayfaOnce=true;
  const bg=st['background-color']||st.background;if(bg!==undefined&&(d.ad==='p'||d.ad==='div'||/^h\d$/.test(d.ad)))p.zemin=renkHex(bg);
  const pk={};for(const a of ['top','left','bottom','right']){const v=st[`border-${a}`];if(v!==undefined)pk[a]=kenarCssOku(v)}
  if(st.border!==undefined)for(const a of ['top','left','bottom','right'])if(pk[a]===undefined)pk[a]=kenarCssOku(st.border);
  if(Object.values(pk).some(Boolean))p.kenar=pk;else delete p.kenar;
  return p;
 }
 function pPrXml(p,sz){
  let x='';
  if(p.sayfaOnce)x+='<w:pageBreakBefore/>';
  if(p.kenar)x+=`<w:pBdr>${['top','left','bottom','right'].filter(a=>p.kenar[a]).map(a=>kenarXml(a,p.kenar[a]).replace('w:space="0"','w:space="1"')).join('')}</w:pBdr>`;
  if(p.zemin)x+=`<w:shd w:val="clear" w:color="auto" w:fill="${p.zemin}"/>`;
  if(p.asili&&p.sol)x+=`<w:tabs><w:tab w:val="left" w:pos="${p.sol}"/></w:tabs>`;
  const sat=p.satir||{line:240,kural:'auto'};
  x+=`<w:spacing w:before="${p.once||0}" w:after="${p.sonra||0}" w:line="${sat.line}" w:lineRule="${sat.kural}"/>`;
  if(p.sol||p.sag||p.asili||p.ilk)x+=`<w:ind w:left="${p.sol||0}" w:right="${p.sag||0}"${p.asili?` w:hanging="${p.asili}"`:p.ilk?` w:firstLine="${p.ilk}"`:''}/>`;
  const jc={center:'center',right:'right',justify:'both',left:'left',start:'left',end:'right'}[String(p.jc||'').toLowerCase()];if(jc)x+=`<w:jc w:val="${jc}"/>`;
  if(sz&&sz!==varsayilanSz){const h=Math.round(sz*2);x+=`<w:rPr><w:sz w:val="${h}"/><w:szCs w:val="${h}"/></w:rPr>`}
  return`<w:pPr>${x}</w:pPr>`;
 }
 const SAYFA_SONU_P='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
 /* blok kapsayıcı (gövde, div, td, li…) → paragraf ve tablo XML'leri */
 function bloklar(d,p,f){
  const cikti=[];let satir=[],satirBicim=null;
  const bosalt=()=>{
   if(satirBicim===null&&!satir.length)return;
   const icerik=satir.join('');
   if(/<w:t[^>]*>[^<]*[^\s<]/.test(icerik)||/<w:(tab|br)\b/.test(icerik))cikti.push(`<w:p>${pPrXml(p,f.sz)}${icerik}</w:p>`);
   satir=[];satirBicim=null;
  };
  for(const c of d.cocuk){
   if(c.ad==='#metin'){
    if(/^[\s]*$/.test(c.metin)&&(!satir.length||/^(table|tbody|thead|tfoot|tr|ul|ol)$/.test(d.ad)))continue;
    satir.push(...satirIci(c,f,p));satirBicim=satirBicim||'';continue;
   }
   if(ATLA.has(c.ad))continue;
   if(sayfaKirMi(c)){bosalt();cikti.push(SAYFA_SONU_P);continue}
   if(c.ad==='hr'){bosalt();cikti.push(`<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="000000"/></w:pBdr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>`);continue}
   if(c.ad==='table'){bosalt();cikti.push(tabloXml(c,f));continue}
   if(c.ad==='ul'||c.ad==='ol'){bosalt();let n=Number(c.oz.start)||1;for(const li of c.cocuk.filter(x=>x.ad==='li')){const on=c.ad==='ul'?'•':`${n++}.`,lp={...pBicim(li,p),sol:(p.sol||0)+360,asili:360,ilk:0};const ic=bloklar(li,lp,bicimGuncelle(li,f));const ilkP=ic.findIndex(x=>x.startsWith('<w:p>'));if(ilkP>=0)ic[ilkP]=ic[ilkP].replace(/(<\/w:pPr>)/,`$1${metinRun(on,f)}<w:r><w:tab/></w:r>`);else ic.push(`<w:p>${pPrXml(lp,f.sz)}${metinRun(on,f)}</w:p>`);cikti.push(...ic)}continue}
   if(BLOK.has(c.ad)){
    bosalt();
    const yeniP=c.ad==='li'?p:pBicim(c,/^(p|h\d|li|dt|dd)$/.test(c.ad)?{jc:p.jc}:p),yeniF=bicimGuncelle(c,f);
    if(c.ad==='p'||/^h\d$/.test(c.ad)){const ic=bloklar(c,yeniP,yeniF);cikti.push(...(ic.length?ic:[`<w:p>${pPrXml(yeniP,yeniF.sz)}</w:p>`]))}
    else cikti.push(...bloklar(c,yeniP,yeniF));
    continue;
   }
   satir.push(...satirIci(c,f,p));satirBicim=satirBicim||'';
  }
  bosalt();
  return cikti;
 }
 /* satır içi öğeler → w:r dizisi */
 function satirIci(d,f,p){
  if(d.ad==='#metin'){const t=veriTemizle(d.metin).replace(/\r?\n/g,' ');return t?[metinRun(t,f)]:[]}
  if(ATLA.has(d.ad))return[];
  if(d.ad==='br')return['<w:r><w:br/></w:r>'];
  if(d.ad==='img')return[];
  const sekme=d.oz?.['data-wb-tab'];
  const g=bicimGuncelle(d,f),ic=d.cocuk.flatMap(c=>BLOK.has(c.ad)?[...satirIci({...c,ad:'span'},g,p),'<w:r><w:br/></w:r>']:satirIci(c,g,p));
  if(sekme!==undefined)return[...ic,'<w:r><w:tab/></w:r>'];
  return ic;
 }
 /* tablo: ızgara (colgroup ya da ilk satır), colspan → gridSpan, rowspan → vMerge */
 function tabloXml(t,f){
  const tStil=stilOku(t.oz?.style);
  const satirlar=[];const topla=d=>{for(const c of d.cocuk){if(c.ad==='tr')satirlar.push(c);else if(/^(tbody|thead|tfoot)$/.test(c.ad))topla(c)}};topla(t);
  if(!satirlar.length)return'';
  const hucreler=tr=>tr.cocuk.filter(c=>c.ad==='td'||c.ad==='th');
  /* yerleşim: rowspan'lı hücrelerin aşağıdaki satırlarda kapladığı sütunlar */
  const dolu=[],yer=[];let sutunSay=0;
  satirlar.forEach((tr,i)=>{let s=0;yer[i]=[];dolu[i]=dolu[i]||[];for(const td of hucreler(tr)){while(dolu[i][s])s++;const cs=Math.max(1,Number(td.oz.colspan)||1),rs=Math.max(1,Number(td.oz.rowspan)||1);yer[i].push({td,s,cs,rs});for(let r=0;r<rs;r++){dolu[i+r]=dolu[i+r]||[];for(let k=0;k<cs;k++)dolu[i+r][s+k]=r?{devam:true,bas:yer[i][yer[i].length-1]}:true}s+=cs}sutunSay=Math.max(sutunSay,s,dolu[i].length)});
  /* sütun genişlikleri */
  const colgroup=t.cocuk.find(c=>c.ad==='colgroup'),cols=colgroup?colgroup.cocuk.filter(c=>c.ad==='col').flatMap(c=>Array(Math.max(1,Number(c.oz.span)||1)).fill(twip(stilOku(c.oz.style).width??c.oz.width))):[];
  let izgara=Array.from({length:sutunSay},(_,i)=>cols[i]||null);
  if(izgara.some(x=>!x)){for(const sat of yer)for(const h of sat){if(h.cs===1&&!izgara[h.s]){const w=twip(stilOku(h.td.oz.style).width??h.td.oz.width);if(w)izgara[h.s]=w}}}
  const toplamW=twip(tStil.width),bilinen=izgara.filter(Boolean).reduce((a,b)=>a+b,0),eksik=izgara.filter(x=>!x).length;
  if(eksik){const kalan=Math.max(eksik*600,(toplamW||9638)-bilinen);izgara=izgara.map(x=>x||Math.round(kalan/eksik))}
  const genislik=izgara.reduce((a,b)=>a+b,0);
  const ind=twip(tStil['margin-left']),orta=/auto/.test(tStil['margin-left']||'')&&/auto/.test(tStil['margin-right']||'');
  let x=`<w:tbl><w:tblPr><w:tblW w:w="${genislik}" w:type="dxa"/>${orta?'<w:jc w:val="center"/>':ind>0?`<w:tblInd w:w="${ind}" w:type="dxa"/>`:''}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${izgara.map(w=>`<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`;
  satirlar.forEach((tr,i)=>{
   const yk=twip(stilOku(tr.oz?.style).height);
   x+=`<w:tr><w:trPr><w:cantSplit/>${yk?`<w:trHeight w:val="${yk}" w:hRule="atLeast"/>`:''}</w:trPr>`;
   const sirali=[];for(let s=0;s<sutunSay;){const h=yer[i].find(y=>y.s===s);if(h){sirali.push(h);s+=h.cs;continue}const dv=dolu[i]?.[s];if(dv&&dv.devam){sirali.push({devam:true,bas:dv.bas,s,cs:dv.bas.cs});s+=dv.bas.cs;continue}s++}
   for(const h of sirali){
    const td=h.devam?h.bas.td:h.td,st=stilOku(td.oz?.style),w=izgara.slice(h.s,h.s+h.cs).reduce((a,b)=>a+b,0);
    const ken={};for(const a of ['top','left','bottom','right']){const v=st[`border-${a}`]??st.border;ken[a]=v===undefined?{sz:4,val:'single',renk:'000000'}:kenarCssOku(v)}
    const pd=String(st.padding||'').split(/\s+/).filter(Boolean),pad=i=>twip(st[`padding-${['top','right','bottom','left'][i]}`]??pd[pd.length===1?0:pd.length===2?i%2:pd.length===3?(i===3?1:i):i]??'0')||0;
    const bg=renkHex(st['background-color']||st.background),va={middle:'center',bottom:'bottom'}[st['vertical-align']]||'top';
    let tcPr=`<w:tcW w:w="${w}" w:type="dxa"/>${h.cs>1?`<w:gridSpan w:val="${h.cs}"/>`:''}${h.devam?'<w:vMerge/>':h.rs>1?'<w:vMerge w:val="restart"/>':''}`;
    tcPr+=`<w:tcBorders>${['top','left','bottom','right'].map(a=>kenarXml(a,ken[a])).join('')}</w:tcBorders>`;
    if(bg)tcPr+=`<w:shd w:val="clear" w:color="auto" w:fill="${bg}"/>`;
    tcPr+=`<w:tcMar><w:top w:w="${pad(0)}" w:type="dxa"/><w:left w:w="${pad(3)}" w:type="dxa"/><w:bottom w:w="${pad(2)}" w:type="dxa"/><w:right w:w="${pad(1)}" w:type="dxa"/></w:tcMar><w:vAlign w:val="${va}"/>`;
    let ic=h.devam?[]:bloklar(td,pBicim(td,{}),bicimGuncelle(td,f));
    ic=ic.filter(y=>y!==SAYFA_SONU_P);
    if(!ic.length||!/<w:p>[\s\S]*<\/w:p>$/.test(ic[ic.length-1]))ic.push('<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>');
    x+=`<w:tc><w:tcPr>${tcPr}</w:tcPr>${ic.join('')}</w:tc>`;
   }
   x+='</w:tr>';
  });
  return x+'</w:tbl>';
 }
 return{bloklar};
}
/* Önizleme HTML'i (tam belge ya da kâğıt) → Word gövdesi XML'i (sectPr hariç). */
function htmlGovde(html,taban={}){
 const kok=htmlAgaci(String(html||''));
 const bul=d=>{if(d.oz&&(d.oz['data-wb-kagit']!==undefined||/\bwb-kagit\b/.test(d.oz.class||'')))return d;for(const c of d.cocuk||[]){const r=bul(c);if(r)return r}return null};
 const govdeBul=d=>{if(d.ad==='body')return d;for(const c of d.cocuk||[]){const r=govdeBul(c);if(r)return r}return null};
 const kagit=bul(kok)||govdeBul(kok)||kok;
 const st=stilOku(kagit.oz?.style),sz=ptDegeri(st['font-size'])||taban.sz||11;
 const c=htmlCevirici({sz});
 const xml=c.bloklar(kagit,{},{sz:null}).join('');
 return xml||'<w:p/>';
}
/* Özgün Word paketinin gövdesini yeni gövdeyle değiştirir: sayfa düzeni (sectPr), stiller ve üst/alt bilgi korunur. → Blob */
async function htmlDocx(html,ozgun){
 const z=await paketAc(ozgun);
 const xml=await dosyaMetni(z,'word/document.xml');
 const bas=xml.indexOf('<w:body>')+8,son=xml.lastIndexOf('</w:body>');if(bas<8||son<0)throw new Error('Word belgesi okunamadı.');
 const g=xml.slice(bas,son),ks=g.lastIndexOf('<w:sectPr'),sect=ks<0?'':g.slice(ks);
 TEMA=temaOku(await dosyaMetni(z,'word/theme/theme1.xml'));
 const st=stilleriOku(await dosyaMetni(z,'word/styles.xml')),taban=birlestir(st.varsayilan.r,st.pVarsayilan?st.p[st.pVarsayilan]?.r:null);
 z.file('word/document.xml',xml.slice(0,bas)+htmlGovde(html,taban)+sect+xml.slice(son));
 for(const ad of Object.keys(z.files))if(z.files[ad].dir)delete z.files[ad];   // klasör girdisi olan .docx bulut ortak düzenlemede açılmayabiliyor
 return z.generateAsync({type:'blob',mimeType:DOCX_TURU,compression:'DEFLATE'});
}

global.WordOnizleme={DOCX_TURU,VERI_BAS,VERI_ARA,VERI_SON,isaretle,veriTemizle,xmlAgaci,htmlAgaci,stilleriOku,numaralariOku,docxHtml,htmlGovde,htmlDocx};
})(window);
