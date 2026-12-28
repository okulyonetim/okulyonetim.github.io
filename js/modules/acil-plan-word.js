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
const ortala=(t,w)=>t.replace('<w:tblInd w:w="0"',`<w:tblInd w:w="${Math.round((tw(GENIS)-w)/2)}"`);
function tablo(t,olcek){
 const en=tw(GENIS)-20,oran=[...t.querySelectorAll('col')].map(c=>parseFloat(c.style.width)||1),top=oran.reduce((a,b)=>a+b,0),g=oran.map(o=>Math.round(en*o/top)),buyuk=t.classList.contains('adp-t--tel')||t.classList.contains('adp-t--ekip'),pay=Math.round(tw(buyuk?1.3:.7)*olcek*.86);
 return tabloBas(g,{ust:pay,yan:tw(1.4)})+[...t.rows].map((tr,y)=>{const bas=!!tr.closest('thead');return`<w:tr><w:trPr><w:cantSplit/></w:trPr>${[...tr.cells].map((h,i)=>hucre(g[i],par(kosular(h,{b:bas||h.classList.contains('brf-b'),sz:bas?19:20,renk:bas?R.yesil:R.yazi}),{al:bas||h.classList.contains('brf-o')?'center':'left',satir:228}),{zemin:bas?R.baslik:tr.classList.contains('brf-cift')?R.zemin:'',renk:R.tablo})).join('')}</w:tr>`}).join('')+'</w:tbl>';
}
/* şema */
const KUTU={'':[R.zemin,R.tablo,R.yazi],soru:[SARI,R.altin,R.yazi],acil:[PEMBE,KIRMIZI,KIRMIZI]};
const kutuIc=(e,dal)=>{const tur=e.classList.contains('adp-kutu--soru')?'soru':e.classList.contains('adp-kutu--acil')?'acil':'',[zemin,renk,yazi]=KUTU[tur],s=e.querySelector('small');return{zemin,renk,ic:par(kosular(e.querySelector('.brf-a'),{b:true,sz:dal?18:20,renk:yazi}),{al:'center',satir:228})+(s?par(kosu(`(${metin(s)})`,{sz:17,b:true,renk:R.yesil}),{al:'center',satir:228}):'')}};
const kutular=(l,dal)=>{const k=l.map(e=>kutuIc(e,dal));return{...k[0],ic:k.map(x=>x.ic).join('')}};
const ok=(e,olcek)=>{const b=e?.querySelector('b');return par((b?kosu(`${metin(b)} `,{b:true,sz:18,renk:KIRMIZI}):'')+kosu('▼',{sz:14,renk:R.yesil}),{al:'center',satir:200,once:Math.round(14*olcek),sonra:Math.round(14*olcek),sonraki:true})};
function semaSatir(sr,olcek){
 let x='';const pay=Math.round(tw(1)*olcek*.8),o=sr.querySelector(':scope>.adp-ok');if(o)x+=o.classList.contains('adp-ok--bos')?ince({satir:Math.round(120*olcek)}):ok(o,olcek);
 const tek=sr.querySelector(':scope>.adp-tek'),yan=sr.querySelector(':scope>.adp-yan'),dal=sr.querySelector(':scope>.adp-dal');
 if(tek){const w=tw(140),k=kutular([...tek.children]);return x+ortala(tabloBas([w],{ust:pay,yan:tw(2)}),w)+`<w:tr><w:trPr><w:cantSplit/></w:trPr>${hucre(w,k.ic,k)}</w:tr></w:tbl>`}
 if(yan){const [a,b,c]=yan.children,g=[tw(96),tw(18),tw(76)],k=kutular([...a.children]),y=kutular([...c.children],true),e=b.querySelector('b');return x+tabloBas(g,{ust:pay,yan:tw(1.4)})+`<w:tr><w:trPr><w:cantSplit/></w:trPr>${hucre(g[0],k.ic,k)}${hucre(g[1],(e?par(kosu(metin(e),{b:true,sz:17,renk:KIRMIZI}),{al:'center'}):'')+par(kosu('►',{sz:14,renk:R.yesil}),{al:'center'}))}${hucre(g[2],y.ic,y)}</w:tr></w:tbl>`}
 if(dal){
  const kol=[...dal.children],n=kol.length,ara=tw(3),w=Math.floor((tw(GENIS)-ara*(n-1))/n),g=kol.flatMap((_,i)=>i?[ara,w]:[w]),bas=kol.map(k=>k.querySelector('.adp-kol-ad')),kt=kol.map(k=>[...k.querySelectorAll(':scope>.adp-kutu')]),en=Math.max(...kt.map(l=>l.length));
  const satir=f=>`<w:tr><w:trPr><w:cantSplit/></w:trPr>${kol.map((_,i)=>(i?hucre(ara,ince()):'')+f(i)).join('')}</w:tr>`;let t=tabloBas(g,{ust:pay,yan:tw(1)});
  if(bas.some(Boolean))t+=satir(i=>bas[i]?hucre(w,par(kosular(bas[i],{b:true,sz:18,renk:R.beyaz}),{al:'center'}),{zemin:R.yesil,renk:R.yesil}):hucre(w,ince()));
  for(let j=0;j<en;j++){if(j)t+=satir(i=>kt[i][j]?hucre(w,par(kosu('▼',{sz:12,renk:R.yesil}),{al:'center',satir:140,kural:'exact'})):hucre(w,ince()));t+=satir(i=>{const e=kt[i][j];if(!e)return hucre(w,ince());const k=kutuIc(e,true);return hucre(w,k.ic,k)})}
  return x+t+'</w:tbl>';
 }
 return x;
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
 if(c.contains('adp-sema'))return tabAd(e.querySelector('.adp-tab-ad'),olcek)+[...e.querySelectorAll(':scope>.adp-sr')].map(s=>semaSatir(s,olcek)).join('')+ince({satir:p(2.4)});
 if(e.matches('figure')){const i=e.querySelector('img'),[w,h]=c.contains('adp-resim')?[parseFloat(i.style.width),parseFloat(i.style.height)]:c.contains('adp-kroki--tam')?[188,129]:[160,109.7];return par(resim(rid(i.getAttribute('src')),w,h),{al:'center',once:p(1),sonra:p(1.5)})}
 if(c.contains('adp-imza')){
  const k=[...e.children].filter(x=>x.tagName==='DIV'),em=e.querySelector('em'),bas=e.querySelector('strong'),kisi=(x,w)=>hucre(w,[...x.children].map((y,i)=>par(kosu(metin(y),{b:!i,sz:i?20:22,renk:R.yazi}),{al:'center'})).join('')),g=[tw(63),tw(63),tw(63)];
  const orta=(m,o)=>par(kosu(m,{b:true,renk:R.yazi,...o}),{al:'center',once:120,sonra:60});
  if(c.contains('adp-imza--uc'))return orta(metin(bas),{sz:24,renk:R.yesil})+tabloBas(g)+`<w:tr>${k.map((x,i)=>kisi(x,g[i])).join('')}</w:tr></w:tbl>`+orta(metin(em),{sz:24});
  return ince({satir:tw(6)})+tabloBas([tw(80),tw(29),tw(80)])+`<w:tr>${kisi(k[0],tw(80))}${hucre(tw(29),ince())}${kisi(k[1],tw(80))}</w:tr></w:tbl>`+ince({satir:tw(8)})+orta(metin(em))+[...k[2].children].map((y,i)=>par(kosu(metin(y),{b:!i,sz:i?20:22,renk:R.yazi}),{al:'center'})).join('');
 }
 return'';
}
function ustBilgi(s){
 const g=[tw(20),tw(122),tw(48)],d=[...s.querySelectorAll('.adp-dok>*')],alt=[tw(26),tw(20)];
 const dok=tabloBas(alt,{yan:tw(.8)})+Array.from({length:d.length/2},(_,i)=>`<w:tr><w:trPr><w:trHeight w:val="${tw(4)}" w:hRule="exact"/></w:trPr>${hucre(alt[0],par(kosu(metin(d[i*2]),{sz:15,renk:R.soluk})),{renk:R.cizgi})}${hucre(alt[1],par(kosu(metin(d[i*2+1]),{b:true,sz:15,renk:R.yazi})),{renk:R.cizgi})}</w:tr>`).join('')+'</w:tbl>'+ince();
 return`${A.BAS}<w:hdr ${A.NS}>${tabloBas(g)}<w:tr><w:trPr><w:trHeight w:val="${tw(18.5)}" w:hRule="exact"/></w:trPr>${hucre(g[0],par(resim('rMeb',16),{al:'center'}))}${hucre(g[1],par(kosu(metin(s.querySelector('.brf-okul')),{b:true,sz:27,renk:R.yesil}),{al:'center'})+par(kosu(metin(s.querySelector('.brf-ust-ad')),{b:true,sz:20,renk:R.soluk,aralik:14}),{al:'center'}))}${hucre(g[2],dok)}</w:tr></w:tbl>${ince()}${tabloBas([tw(65),tw(60),tw(65)])}<w:tr><w:trPr><w:trHeight w:val="45" w:hRule="exact"/></w:trPr>${[R.yesil,R.altin,R.yesil].map((z,i)=>hucre(tw(i===1?60:65),ince(),{zemin:z})).join('')}</w:tr></w:tbl>${ince()}</w:hdr>`;
}
async function paketle(kok,resimler){
 const src=[...new Set([...kok.querySelectorAll('.brf-govde img')].map(i=>i.getAttribute('src')).filter(s=>/^data:image\/(png|jpeg);base64,/.test(s)))],r={...resimler},ek=src.map((s,i)=>{r[`gorsel${i}`]=s;return[`rGorsel${i}`,`gorsel${i}`]}),rid=s=>`rGorsel${src.indexOf(s)}`;
 r.kapak=await global.AcilPlanModule.kapakZemini(kok.querySelector('.brf-kapak-foto')?.getAttribute('src')||'');
 return W.paketle(kok,r,{ek,parca:k=>{
  A.sifirla();const s=[...k.querySelectorAll('.brf-sayfa')],kp=s.find(x=>x.classList.contains('brf-kapak')),on=s.filter(x=>x.classList.contains('brf-onsayfa')),ana=s.filter(x=>x!==kp&&!on.includes(x));
  const govde=ana.map((x,i)=>{const olcek=parseFloat(x.dataset.olcek)||1,ic=[...x.querySelector('.brf-govde').children].map(e=>oge(e,olcek,rid)).join('')||ince();return A.sayfaBol(!!i,ic)}).join('');
  return{document:`${A.BAS}<w:document ${A.NS}><w:body>${A.kapak(kp,A.bolumDuzeni('kapak'))}${on.map((x,i)=>A.icindekiler(x,!i,i===on.length-1?A.bolumDuzeni('on'):'')).join('')}${govde}${A.bolumDuzeni('ana')}</w:body></w:document>`,header:ustBilgi(ana[0]),footer:A.altBilgi()};
 }});
}
global.AcilPlanWord={paketle,oge};
})(window);
