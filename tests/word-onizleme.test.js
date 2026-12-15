const fs=require('fs');
const vm=require('vm');
const assert=require('assert');
const path=require('path');
const JSZip=require('../assets/vendor/jszip.min.js');
const zip=require('./helpers/zip');

/* Word ↔ A4 önizleme (js/modules/word-onizleme.js): kulüp evraklarının hepsi önizlemeye çevrilir, önizleme Word'e geri yazılır. */
const win={console,JSZip,Blob};win.window=win;win.globalThis=win;vm.createContext(win);
vm.runInContext(fs.readFileSync('js/modules/word-onizleme.js','utf8'),win,{filename:'word-onizleme'});
const W=win.WordOnizleme;
const metin=x=>x.replace(/<w:tab\/>/g,' ').replace(/<w:br\/>/g,'\n').replace(/<\/w:p>/g,'\n').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"');
const sade=s=>s.replace(/[\s\u00a0]+/g,'');
const htmlMetni=h=>h.replace(/<br>/g,'\n').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
function dengeli(xml,ad){
 const st=[];for(const t of xml.match(/<[^>!?][^>]*>/g)||[]){if(/\/>$/.test(t))continue;const n=/^<\/?([A-Za-z0-9:_.-]+)/.exec(t)[1];if(t[1]==='/'){assert.strictEqual(st.pop(),n,`${ad}: kapanış etiketi uyumsuz (${n})`)}else st.push(n)}
 assert.strictEqual(st.length,0,`${ad}: açık etiket kaldı`);
}

(async()=>{
/* ── bütün kulüp evrakları: metin kaybı yok, tablo ve birleşik hücreler korunur, sayfa sonları aynı ── */
const dosyalar=fs.readdirSync('assets/kulup').flatMap(k=>fs.readdirSync(`assets/kulup/${k}`).filter(f=>f.endsWith('.docx')).map(f=>`assets/kulup/${k}/${f}`));
assert(dosyalar.length>=40,'Kulüp evrakları bulunur.');
for(const f of dosyalar){
 const b=fs.readFileSync(f),ozgun=zip.oku(b)['word/document.xml'].toString('utf8');
 const o=await W.docxHtml(b);
 assert(o.html.startsWith('<div class="wb-kagit" data-wb-kagit')&&o.html.endsWith('</div>'),`${f}: kâğıt kökü`);
 assert.strictEqual(typeof o.yatay,'boolean');assert(o.kenarBosluk>=3&&o.kenarBosluk<=20,`${f}: kenar boşluğu`);
 assert.strictEqual(o.yatay,/w:orient="landscape"/.test(ozgun)||/<w:pgSz[^>]*w:w="16838"/.test(ozgun),`${f}: sayfa yönü`);
 assert.strictEqual(sade(htmlMetni(o.html.replace(/<span data-wb-numara>[\s\S]*?<\/span><\/span>|<span data-wb-numara>[\s\S]*?<\/span>/g,''))),sade(metin(ozgun.slice(ozgun.indexOf('<w:body>')))),`${f}: önizlemede metin eksiksiz (Word numaraları ayrıca)`);
 if(/<w:numPr>/.test(ozgun))assert(o.html.includes('data-wb-numara'),`${f}: numaralı satırların numarası önizlemede`);
 assert.strictEqual((o.html.match(/<table/g)||[]).length,(ozgun.match(/<w:tbl>/g)||[]).length,`${f}: tablo sayısı`);
 const sayfa=(ozgun.match(/<w:br w:type="page"\/>/g)||[]).length+(ozgun.match(/<w:pageBreakBefore\/>/g)||[]).length;
 assert.strictEqual((o.html.match(/data-wb-sayfa/g)||[]).length,sayfa,`${f}: sayfa sonları`);
 if(/<w:vMerge w:val="restart"\/>/.test(ozgun))assert(/rowspan="\d+"/.test(o.html),`${f}: dikey birleşik hücre`);
 if(/<w:gridSpan w:val="\d+"\/>/.test(ozgun))assert(/colspan="\d+"/.test(o.html),`${f}: yatay birleşik hücre`);
 /* geri: aynı metin, aynı sayfa düzeni, dengeli XML; klasör girdisi yok */
 const geri=await W.htmlDocx(o.html,b),gz=zip.oku(Buffer.from(await geri.arrayBuffer())),gx=gz['word/document.xml'].toString('utf8');
 dengeli(gx,f);
 assert.strictEqual(sade(metin(gx)),sade(htmlMetni(o.html)),`${f}: Word'e geri yazılınca metin eksiksiz`);
 assert.strictEqual(/<w:sectPr[\s\S]*<\/w:sectPr>/.exec(gx)[0],/<w:sectPr[\s\S]*<\/w:sectPr>/.exec(ozgun)[0],`${f}: sayfa düzeni korunur`);
 assert.strictEqual((gx.match(/<w:tbl>/g)||[]).length,(ozgun.match(/<w:tbl>/g)||[]).length,`${f}: tablolar Word'de de tablo`);
 assert.strictEqual((gx.match(/w:type="page"/g)||[]).length+(gx.match(/<w:pageBreakBefore\/>/g)||[]).length,sayfa,`${f}: sayfa sonları Word'de de`);
 assert(!Object.keys(gz).some(n=>n.endsWith('/')),`${f}: klasör girdisi yazılmaz`);
}

/* ── biçim: kalın / italik / boyut / hizalama / girinti / kenarlık / gölge; değer işaretleri ── */
const belge=`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="120" w:after="240"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="28"/></w:rPr><w:t>BAŞLIK</w:t></w:r></w:p>
<w:p><w:pPr><w:ind w:left="567" w:hanging="283"/><w:jc w:val="both"/></w:pPr><w:r><w:t>1.</w:t></w:r><w:r><w:tab/></w:r><w:r><w:rPr><w:i/></w:rPr><w:t xml:space="preserve">Madde </w:t></w:r><w:r><w:t>${W.isaretle('AD','Ayşe &amp; Ali')}</w:t></w:r></w:p>
<w:tbl><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="6" w:color="000000"/><w:left w:val="single" w:sz="6"/><w:bottom w:val="single" w:sz="6"/><w:right w:val="single" w:sz="6"/><w:insideH w:val="single" w:sz="6"/><w:insideV w:val="single" w:sz="6"/></w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="2000"/><w:gridCol w:w="3000"/></w:tblGrid>
<w:tr><w:tc><w:tcPr><w:vMerge w:val="restart"/><w:shd w:val="clear" w:fill="D9D9D9"/></w:tcPr><w:p><w:r><w:t>A</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>B</w:t></w:r></w:p></w:tc></w:tr>
<w:tr><w:tc><w:tcPr><w:vMerge/></w:tcPr><w:p/></w:tc><w:tc><w:p><w:r><w:t>C</w:t></w:r></w:p></w:tc></w:tr>
<w:tr><w:tc><w:tcPr><w:gridSpan w:val="2"/><w:tcBorders><w:bottom w:val="nil"/></w:tcBorders></w:tcPr><w:p><w:r><w:t>D</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
<w:p><w:r><w:br w:type="page"/></w:r></w:p><w:p><w:r><w:t>SON</w:t></w:r></w:p>
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="851" w:right="1134" w:bottom="851" w:left="1134"/></w:sectPr></w:body></w:document>`;
const z=new JSZip();z.file('word/document.xml',belge);z.file('[Content_Types].xml','<Types/>');
const tampon=await z.generateAsync({type:'nodebuffer'});
const o=await W.docxHtml(tampon);
assert(o.html.includes('<b><span style="font-size:14pt">BAŞLIK</span></b>')&&/text-align:center/.test(o.html)&&/margin:6pt 0pt 12pt 0pt/.test(o.html),'Kalın, boyut, ortalı, paragraf boşlukları.');
assert(o.html.includes('text-indent:-14.15pt')&&o.html.includes('margin:0pt 0pt 0pt 28.35pt')&&o.html.includes('data-wb-tab="h"'),'Asılı girinti ve sekme.');
assert(o.html.includes('<i>Madde </i>')&&o.html.includes('<span data-sablon-veri="AD">Ayşe &amp; Ali</span>'),'İtalik; uygulama değeri işaretli.');
assert(/rowspan="2"[^>]*background-color:#d9d9d9/.test(o.html)&&o.html.includes('colspan="2"')&&/border-bottom:none/.test(o.html),'Birleşik hücreler, gölge, kenarsız kenar.');
assert.strictEqual((o.html.match(/data-wb-sayfa/g)||[]).length,1,'Sayfa sonu.');
assert.deepStrictEqual(JSON.parse(JSON.stringify(o.kenarMm)),{ust:15.01,alt:15.01,sol:20,sag:20});assert.strictEqual(o.kenarBosluk,20,'Tek kenar boşluğu sol/sağ kenardan.');
/* önizlemede yapılan düzenleme (tarayıcının designMode çıktısı) Word'e yazılır */
const duzenli=o.html.replace('BAŞLIK','YENİ BAŞLIK').replace('<p style="margin:0pt 0pt 0pt 0pt;line-height:1.15">SON</p>','<p style="text-align:right">SON <b>kalın</b> <span style="font-size:16pt">büyük</span> <font face="Arial">arial</font><br>ikinci satır</p><ul><li>madde</li></ul><div style="break-before:page">yeni sayfa</div>');
assert(duzenli.includes('yeni sayfa'),'Düzenleme uygulandı.');
const g=zip.oku(Buffer.from(await (await W.htmlDocx(`<!doctype html><html><body><main class="ka-report">${duzenli}</main></body></html>`,tampon)).arrayBuffer()))['word/document.xml'].toString('utf8');
dengeli(g,'düzenlenmiş');
assert(metin(g).includes('YENİ BAŞLIK')&&metin(g).includes('Ayşe & Ali')&&!/[\ue000-\ue002]/.test(g),'Metin ve değer Word\'de; işaret yok.');
assert(/<w:jc w:val="right"\/>[\s\S]*SON/.test(g)&&/<w:b\/><w:bCs\/><\/w:rPr><w:t xml:space="preserve">kalın/.test(g)&&/<w:sz w:val="32"\/>[\s\S]{0,60}büyük/.test(g)&&/w:ascii="Arial"[\s\S]{0,200}arial/.test(g),'Hizalama, kalın, boyut, yazı tipi.');
assert(/<w:br\/>[\s\S]{0,80}ikinci satır/.test(g)&&/•<\/w:t><\/w:r><w:r><w:tab\/><\/w:r>[\s\S]{0,80}madde/.test(g)&&/<w:pageBreakBefore\/>[\s\S]{0,300}yeni sayfa/.test(g),'Satır sonu, madde işareti, sayfa sonu.');
assert(/<w:vMerge w:val="restart"\/>/.test(g)&&/<w:vMerge\/>/.test(g)&&/<w:gridSpan w:val="2"\/>/.test(g)&&/w:fill="D9D9D9"/.test(g),'Birleşik hücreler ve gölge Word\'de.');
assert(/<w:ind w:left="567" w:right="0" w:hanging="283"\/>/.test(g)&&/1\.<\/w:t><\/w:r><w:r><w:tab\/>/.test(g),'Asılı girinti ve sekme Word\'de.');
assert(/<w:sectPr><w:pgSz w:w="11906" w:h="16838"\/><w:pgMar w:top="851"/.test(g),'Sayfa düzeni korunur.');
/* HTML okuyucu: etiket dışı ve kaçışlı metin */
assert.strictEqual(W.htmlGovde('<div class="wb-kagit"><p>a &lt;b&gt; &amp; c&nbsp;d</p></div>').includes('a &lt;b&gt; &amp; c\u00a0d'),true);
assert.strictEqual(W.veriTemizle(W.isaretle('X','bir\niki')),'bir\niki','Çok satırlı değer satır satır işaretlenir.');

/* kayıt noktaları */
const sw=fs.readFileSync('service-worker.js','utf8');assert(sw.includes('./js/modules/word-onizleme.js?v=1'),'Çevrimdışı için önbellekte.');
const src=fs.readFileSync('js/modules/word-onizleme.js','utf8');assert(!/<style|createElement\('style'\)|localStorage/.test(src),'Stil gömmez, depolamaya yazmaz.');
console.log('word-onizleme.test.js OK');
})().catch(e=>{console.error(e);process.exit(1)});
