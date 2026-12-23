// PDF Araçları (üretim çekirdeği) ve Klasör Sırtlığı: sayfa yönü, yan yatırma, serbest tasarım belgesi, erişim ve çevrimdışı dosyalar.
const fs=require('fs'),assert=require('assert'),vm=require('vm');
const oku=f=>fs.readFileSync(f,'utf8');
/* pdf-lib dizileri aynı ortamda ister: modüller bu süreçte, sahte bir pencereyle çalıştırılır */
function ortam(){
  const doc={documentElement:{},fonts:{},addEventListener(){},getElementById:()=>null};
  Object.assign(global,{window:global,self:global,document:doc,location:{href:'https://okul.test/'},getComputedStyle:()=>({getPropertyValue:()=>''}),fetch:async u=>{const b=fs.readFileSync(u);return{ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}}});
  const yukle=f=>vm.runInThisContext(oku(f),{filename:f});global.AppLoader={loadScript:async f=>yukle(f)};return{w:global,yukle};
}
(async()=>{
  const {w,yukle}=ortam();yukle('js/modules/yerlesim-motoru.js');yukle('js/modules/pdf-araclari.js');yukle('js/modules/folder-spine.js');yukle('js/modules/folder-spine-tasarim.js');
  // ── sayfa düzeni
  const E=w.FolderSpine.engine,P=(o)=>E.pageLayout({size:'ozel',margin:5,gap:0,cut:'line',...o});
  let p=P({w:3,h:15.5,yon:'dikey'});assert.deepEqual([p.per,p.don,p.W,p.H],[6,false,30,155],'3×15,5 cm dikey A4: 6 adet, ölçü bozulmaz');
  p=P({w:3,h:15.5,yon:'yatay'});assert.deepEqual([p.per,p.don,p.W,p.H],[9,false,30,155],'yatay A4: 9 adet');
  p=P({w:5,h:28,yon:'yatay'});assert.deepEqual([p.per,p.don,p.W,p.H,p.cw,p.ch],[4,true,50,280,280,50],'yatay sayfaya dik sığmayan sırtlık yan yatırılır, ölçüsü bozulmaz');
  p=P({w:5,h:28});assert.deepEqual([p.per,p.don],[4,false],'yön verilmemiş eski kayıtlar dikey sayılır');
  const css=oku('css/design-system-base.css');assert(/\.ka-spine-sheet\{contain:size layout/.test(css),'Sayfa tek parça sayılmalı (yan yatan uzun sırtlığın yazısı sonraki sayfaya kaymasın).');
  // ── sayfa aralığı
  const A=w.PdfAraclari.araliklar;assert.equal(JSON.stringify(A('1-3, 5,7-',8)),'[[0,1,2],[4],[6,7]]');for(const k of['0','9','3-1','a','-','','2 4'])assert.throws(()=>A(k,8),undefined,k);
  // ── PDF üretimi: Türkçe yazı, sayfa sırası, döndürme, form alanı
  yukle('assets/vendor/pdf/pdf-lib.min.js');const L=w.PDFLib,k=await L.PDFDocument.create();for(const g of [301,302,303])k.addPage([g,400]);k.getForm().createTextField('ad').addToPage(k.getPage(0),{x:10,y:10,width:50,height:20});const veri=await k.save();
  const ac=async b=>L.PDFDocument.load(new Uint8Array(await b.arrayBuffer())),Y=w.YerlesimMotoru;
  const nes=[Y.nesneYap('metin',{metin:'İĞÜŞÖÇ ığüşöç ₺',x:10,y:10,w:200,h:20}),Y.nesneYap('metin',{metin:'uzun bir satır kutuya sığmayınca alta geçer',sabit:true,kalin:true,x:10,y:40,w:80,h:60,don:15}),Y.nesneYap('dortgen',{x:5,y:5,kose:4}),Y.nesneYap('dortgen',{x:5,y:5}),Y.nesneYap('elips',{}),Y.nesneYap('cizgi',{h:0,uc:'son'}),Y.nesneYap('vurgu',{}),Y.nesneYap('kapat',{}),Y.nesneYap('kalem',{yollar:[[[0,0],[1,1]]]})];
  let c=await ac(await w.PdfAraclari.uret([0,1,2].map(i=>({veri,sayfa:i,don:i===1?90:0,en:301+i,boy:400,nesneler:i===0?nes:[]}))));
  assert.equal(c.getPageCount(),3);assert.equal(c.getPage(1).getRotation().angle,90);assert.equal(c.getForm().getFields().length,1,'Sayfa düzeni değişmezse form alanları korunur.');
  c=await ac(await w.PdfAraclari.uret([{veri,sayfa:2,don:0,en:303,boy:400},{veri:null,don:0,en:210,boy:297},{veri,sayfa:0,don:270,en:301,boy:400}]));
  assert.equal(JSON.stringify(c.getPages().map(s=>[s.getWidth(),s.getRotation().angle])),'[[303,0],[210,0],[301,270]]');
  // ── sözleşme: erişim, çevrimdışı, gizlilik
  const sw=oku('service-worker.js'),shell=oku('js/core/shell-ui.js'),src=oku('js/modules/pdf-araclari.js');
  for(const f of['yerlesim-motoru','folder-spine-tasarim','pdf-araclari'])assert(sw.includes(`./js/modules/${f}.js?v=`),f+' çevrimdışı listede olmalı');
  assert(/registerPageRoute\('pdf-merge'[\s\S]{0,700}PdfAraclari\.open\(root\)/.test(shell),'pdf-merge rotası PDF Araçları sayfasını açmalı');
  assert(!/https?:\/\/(?!www\.w3)/.test(src),'PDF Araçları dış adrese bağlanmamalı: dosya cihazda kalır, kütüphaneler yereldir');
  for(const f of['pdf.min.js','pdf.worker.min.js','pdf-lib.min.js','fontkit.umd.min.js',...['Sans','Serif','Mono'].flatMap(a=>['Regular','Bold','Italic','BoldItalic'].map(b=>`fonts/${a}-${b}.ttf`))])assert(fs.existsSync('assets/vendor/pdf/'+f),f);
  console.log('PDF Araçları ve sırtlık serbest tasarım testleri geçti.');
})().catch(e=>{console.error(e);process.exit(1)});
/* Serbest tasarım: öğeye dokununca özellikleri açılır (telefonda sekmeli sabit panel) */
{const fs=require('fs'),path=require('path'),oku=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),m=oku('js/modules/yerlesim-motoru.js'),t=oku('js/modules/folder-spine-tasarim.js'),c=oku('css/design-system-base.css');
for(const x of ["'gorunum','Görünüm'","'yer','Boyut ve yer'","'sira','Sıra ve hiza'",'Çizgi kalınlığı','Saydamlık','data-sr=','elementsFromPoint'])require('assert')(m.includes(x),'Öğe özellikleri eksik: '+x);
require('assert')(t.includes('data-secili')&&c.includes('.ka-tv-tas[data-secili] .ka-tv-sagk'),'Telefonda seçili öğenin özellikleri tuvalin hemen altında açılmalı.');}
{const fs=require('fs'),path=require('path'),a=require('assert'),oku=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),t=oku('js/modules/folder-spine-tasarim.js'),c=oku('css/design-system-base.css');
a(t.includes("p.setAttribute('role','dialog')")&&t.includes('data-close'),'Telefonda tam ekran tasarım Android geri tuşuyla kapanabilmeli.');
a(t.includes('parmak.size===2')&&t.includes('yakinlas(iki.z*o.d/iki.d'),'Tuval iki parmakla yakınlaşmalı.');a(/\.ka-tv-sahne\{[^}]*touch-action:none/.test(c),'Tuvalde tarayıcı hareketi kapalı olmalı.');}
