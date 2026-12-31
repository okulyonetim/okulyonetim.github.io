/* Servis formlarını toplu yazdırma: her servis kendi yaprağında, pasif servis yok, adet ve ortak bilgiler uygulanır. */
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const kaynak=fs.readFileSync('js/modules/transport.js','utf8'),i=kaynak.lastIndexOf('(function(global){');
const veri={servisler:[{id:'a',servisAdi:'Aydınlar',plaka:'23 A 1'},{id:'b',servisAdi:'Balıbey',plaka:'23 B 2',durum:'Aktif'},{id:'c',servisAdi:'Eski',plaka:'23 C 3',durum:'Pasif'}],veliler:[{id:'v1',ogrenciAdi:'Öğrenci Bir',servisId:'a'}],ogretmenler:[{id:'o1',ad:'Ayşe',soyad:'Yılmaz',unvan:'Öğretmen'}]};
const cikan=[],w={console,setTimeout,document:{getElementById:()=>null},AppStore:{data:t=>veri[t]||[]},ReportEngine:{documentHtml:(t,b,o)=>{cikan.push({t,b,o});return b},previewHtml:()=>null}};w.window=w;w.global=w;w.globalThis=w;
vm.createContext(w);vm.runInContext(kaynak.slice(i),w);
(async()=>{
 const T=w.TransportReports,say=(h,x)=>h.split(x).length-1;
 await T.topluYazdir({tur:'denetim',ids:['a','b'],adet:2,ogretmen:'Ayşe Yılmaz',tarih:'31.12.2026'});
 let c=cikan.pop();assert.strictEqual(say(c.b,'class="trp-yaprak '),4);assert.strictEqual(say(c.b,'31.12.2026'),4);assert.strictEqual(say(c.b,'value="Ayşe Yılmaz" selected'),4);assert(c.b.indexOf('23 A 1')<c.b.indexOf('23 B 2'));
 assert(/break-after:page/.test(c.o.extraHead)&&/ka-pagepad>:is\(thead,tfoot\)\{display:none/.test(c.o.extraHead),'Yapraklar ayrı sayfada olmalı, araya boş sayfa girmemeli');
 await T.topluYazdir({tur:'takip',ids:['a','b'],yil:2027,ay:0});
 c=cikan.pop();assert.strictEqual(say(c.b,'class="trp-yaprak '),2);assert.strictEqual(say(c.b,'31 Ocak 2027'),2);assert.strictEqual(say(c.b,'Öğrenci Bir'),1);
 await assert.rejects(()=>T.topluYazdir({tur:'denetim',ids:[]}));
 console.log('Servis toplu yazdırma testi geçti.')
})().catch(e=>{console.error(e);process.exit(1)});
