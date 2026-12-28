/* Acil Durum Eylem Planı: bilgi önceliği, ekipler, metin şablonu, sayfalama ve uygulama bağlantıları */
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const read=p=>fs.readFileSync(p,'utf8'),coreSrc=read('js/modules/acil-plan-core.js'),ui=read('js/modules/acil-plan.js'),word=read('js/modules/acil-plan-word.js'),nav=read('js/core/app-nav.js'),shell=read('js/core/shell-ui.js'),sw=read('service-worker.js'),css=read('css/design-system-base.css');
const ctx={console,TextEncoder};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(read('js/modules/brifing-core.js'),ctx);vm.runInContext(coreSrc,ctx);new Function(ui);new Function(word);
const C=ctx.AcilPlanCore,M=JSON.parse(read('data/acil-plan/metin.json')),eq=(a,b,m)=>assert.deepStrictEqual(JSON.parse(JSON.stringify(a)),b,m);

/* metin: kimlikler tekil, yer tutucular tanımlı, resimler depoda */
const id=M.ogeler.map(o=>o.id);assert(id.length>600&&new Set(id).size===id.length,'Her öğenin kalıcı ve tekil kimliği vardır.');
const alanlar=new Set([...C.GRUPLAR.flatMap(g=>g.alan),...C.TEL_ALAN,...C.TATBIKAT].map(a=>a[0]).concat('OKUL','sayfaSayisi'));
for(const m of JSON.stringify(M).matchAll(/\{\{(\w+)\}\}/g))assert(alanlar.has(m[1]),`Formda olmayan alan: ${m[1]}`);
assert(!/Koruk|Çanakkale|ÇANAKKALE/.test(JSON.stringify(M)),'Okula özel ad metinde değil formdadır.');
for(const o of M.ogeler)if(o.t==='resim')assert(fs.existsSync(`assets/acil-plan/${o.src}`)&&sw.includes(`./assets/acil-plan/${o.src}`),o.src);

/* kişiler ve öncelik */
const kisi=C.kisiler({ogretmenler:[{id:'1',ad:'Ayşe',soyad:'IŞIK',unvan:'Müdür Yardımcısı'},{id:'2',ad:'Ali',soyad:'VELİ'},{id:'3',ad:'Pasif',soyad:'KİŞİ',aktif:false}],personel:[{ad:'Can DEMİR',gorev:'Hizmetli'}]});
eq(kisi.map(k=>[k.ad,k.unvan]),[['Ayşe IŞIK','Müdür Yardımcısı'],['Ali VELİ','Öğretmen'],['Can DEMİR','Hizmetli']]);assert(C.kisiIzi('AYŞE  IŞIK')===kisi[0].iz,'Kişi izi yazım biçiminden bağımsızdır.');
const oto=C.otomatik({okulAdlari:{ortaokul:'Deneme Ortaokulu'},il:'VAN',mudur:'Zeki MÜDÜR',kisi},'2026-2027'),coz=(k,yil='2026-2027')=>C.cozucu({yil,kayitlar:k,oto,kisi});
let c=coz([]);eq(['okul','il','isverenAd','vekilAd','kapakYil','gecerlilik'].map(a=>c.alan(a).v),['Deneme Ortaokulu','Van','Zeki MÜDÜR','Ayşe IŞIK','2026','01/01/2032']);
eq(c.liste('ekip:koordinator')[0],{ad:'Ayşe IŞIK',gorev:'Acil Durum Koordinatörü',unvan:'Müdür Yardımcısı'});
const K26={id:'acil-plan-2026-2027',elle:{'f:okul':'Yeni Ad','f:kapakTarih':'01.09.2026','ekip:koruma':[{ad:'Ali VELİ',gorev:'x',unvan:'y'}],'m:2/2':''}};
c=coz([K26,{id:'brifing-2026-2027',yil:'2026-2027',elle:{'f:il':'yanlış'}}]);eq([c.alan('okul').s,c.alan('okul').ilk,c.alan('il').v],['elle','Deneme Ortaokulu','Van']);
c=coz([K26],'2027-2028');eq([c.alan('okul').v,c.alan('okul').s,c.alan('kapakTarih').v,c.liste('ekip:koruma').length,c.metin('m:2/2')],['Yeni Ad','miras','',1,''],'Yeni yıl önceki yıldan başlar; yıla bağlı tarih taşınmaz.');
c=coz([{...K26,elle:{'f:okul':null}}]);eq(c.alan('okul').v,'Deneme Ortaokulu','null elle yazılanı kaldırır.');

/* düzenlenen metin alanlara bağlı kalır */
c=coz([]);eq(C.sablonaCevir('Bu plan **Deneme Ortaokulu Müdürlüğünde** geçerlidir!','Bu plan **{{okul}} Müdürlüğünde** geçerlidir.',c),'Bu plan **{{okul}} Müdürlüğünde** geçerlidir!');
eq(C.sablonaCevir('Toplam 55 sayfa.','Toplam {{sayfaSayisi}} sayfa.',c,55),'Toplam {{sayfaSayisi}} sayfa.');
const b=C.belge(M,c);b.birim.forEach(x=>{if(x.kur)x.html=x.kur(()=>8)});const h=b.birim.map(x=>x.html).join('');assert(!h.includes('{{')&&h.includes('DENEME ORTAOKULU MÜDÜRLÜĞÜ')&&!h.includes('undefined'));
assert(!C.belge(M,coz([K26])).birim.some(x=>x.html?.includes('data-k="m:2/2"')),'Silinen metin plana girmez.');
assert(C.belge(M,coz([{id:'acil-plan-2026-2027',elle:{'f:okul':'<img src=x>'}}])).birim.every(x=>!(x.html||x.kur(()=>8)).includes('<img src=x>')),'Form bilgisi HTML olarak işlenmez.');

/* şemalar: kutular kâğıda sığar, birbirine binmez; her ok bir kutunun kenarında biter; sorular dışında bağlantısız kutu kalmaz */
for(const x of b.birim.filter(x=>x.sema))for(const yuk of [6,14]){
 const r=C.semaKur(x.sema,(_,__,w)=>yuk+(w<50?6:0)),y=(a,c)=>Math.abs(a-c)<.05;
 for(const q of r.kutu)assert(q.x>=-.01&&q.x+q.w<=190.01&&q.y+q.h<=r.h+.01,'Kutu kâğıttan taşmaz.');
 r.kutu.forEach((p,i)=>r.kutu.slice(i+1).forEach(q=>assert(p.x+p.w<=q.x+.01||q.x+q.w<=p.x+.01||p.y+p.h<=q.y+.01||q.y+q.h<=p.y+.01,'Kutular birbirine binmez.')));
 for(const c of r.cizgi.filter(c=>c.ok)){const [px,py]=c.n.at(-1);assert(r.kutu.some(q=>y(py,q.y)&&px>q.x&&px<q.x+q.w||y(px,q.x)&&py>q.y&&py<q.y+q.h),'Ok bir kutunun kenarında biter.')}
 for(const c of r.cizgi)for(let i=1;i<c.n.length;i++)assert(y(c.n[i][0],c.n[i-1][0])||y(c.n[i][1],c.n[i-1][1]),'Çizgiler yatay ya da düşeydir.');
 const bagli=q=>r.cizgi.some(c=>[c.n[0],c.n.at(-1)].some(([a,d])=>(y(d,q.y)||y(d,q.y+q.h))&&a>=q.x-.05&&a<=q.x+q.w+.05||(y(a,q.x)||y(a,q.x+q.w))&&d>=q.y&&d<=q.y+q.h));
 if(r.kutu.length>1)for(const q of r.kutu)assert(q.tur==='not'||bagli(q),'Bağlantısız kutu: '+q.html.slice(0,160));
}

{const k=C.kapakHtml(coz([{id:'acil-plan-2026-2027',elle:{'f:kapakTarih':'Ocak 2026'}}]),'');assert(k.includes('HAZIRLAYANLAR')&&['kulupAd','vekilAd','isverenAd'].every(a=>k.includes(`data-k="f:${a}"`))&&k.includes('OCAK 2026')&&!h.includes('HAZIRLAYANLAR'),'Hazırlayanlar ve tarih kapaktadır, planın içinde yinelenmez.')}

{const o=M.ogeler.find(x=>x.id==='9.6.4/23'),n=o.satir.length,uygula=(e,l)=>{for(const [k,v] of l)e[k]=v;return coz([{id:'acil-plan-2026-2027',elle:e}])},e={};
 let c2=coz([{id:'acil-plan-2026-2027',elle:e}]),l=C.tabloSatirlari(o,c2);assert.equal(l.length,n);
 c2=uygula(e,C.tabloDegistir(o,c2,[l[0],'xa',...l.slice(1)]));assert.equal(c2.metin('m:9.6.4/23:xa:0'),'2. ');assert(c2.metin('m:9.6.4/23:1:0').startsWith('3. '),'Eklenen satırdan sonrakiler yeniden numaralanır.');
 c2=uygula(e,C.tabloDegistir(o,c2,l.slice(1)));assert(c2.metin('m:9.6.4/23:1:0').startsWith('1. ')&&C.tabloSatirlari(o,c2).length===n-1,'Silinen satırdan sonra numaralar kapanır.');
 const h2=C.belge(M,c2).birim.map(b=>b.html||'').join('');assert(!h2.includes('data-k="m:9.6.4/23:0:0"')&&h2.includes('data-k="m:9.6.4/23:1:0"'))}

/* sayfalama: konu bölünmez, kısa konular sayfayı paylaşır, uzun konu alt başlığından bölünür; hiçbir birim kaybolmaz */
const olc=x=>[...x.matchAll(/h(\d+)/g)].reduce((t,m)=>t+Number(m[1]),0),B=(n,o={})=>({html:`<p>h${n}</p>`,...o}),K_=(n,bas,o={})=>B(n,{kal:true,bas,...o}),sayfa=(l,o={})=>C.yerlestir(l,{olc,parca:()=>[],H:()=>100,...o}).map(s=>s.match(/h\d+/g));
eq(sayfa([K_(5,1),B(30),K_(6,2),B(20),K_(7,2),B(50),K_(8,1),B(20)]),[['h5','h30','h6','h20'],['h7','h50','h8','h20']],'Sığmayan konu bütün olarak sonraki sayfaya geçer.');
eq(sayfa([K_(5,1),B(60),K_(6,2),B(31),K_(7,3),B(40),K_(8,3),B(70)]),[['h5','h60'],['h6','h31','h7','h40'],['h8','h70']],'Uzun konu yeni sayfada başlar, alt başlığından bölünür.');
eq(sayfa([K_(5,1),B(50),K_(6,2),B(40)],{H:i=>i?100:60}),[['h5','h50'],['h6','h40']],'Üst başlıklı ilk sayfanın alanı daha kısadır.');
eq(sayfa([K_(5,1),B(98)],{sigar:(h,H)=>olc(h)*.9<=H}),[['h5','h98']],'Az farkla sığmayan konuda aralıklar daralır.');
eq(sayfa([K_(5,1),B(60),B(50,{yuzer:true}),B(30),B(20)]),[['h5','h60','h30'],['h50','h20']],'Tek sayfadan uzun alt başlıkta şemanın önündeki boşluğu metin doldurur.');
const sat=[1,2,3,4,5],sar=l=>`<t>h${10+l.length*30}:${l.join('')}</t>`;eq(C.yerlestir([{parca:sat,sar,html:sar(sat)}],{olc,parca:()=>sat.map(()=>30),H:()=>100}).map(s=>s.match(/:(\d+)/)[1]),['123','45']);
assert(/C\.sayfaHtml\(i\?'':ust,sayi/.test(ui)&&word.includes('<w:titlePg/>'),'Üst başlık yalnız ilk sayfadadır (ekran, PDF, Word).');

/* uygulama bağlantıları */
assert(!/\['acil-plan',[^\]]*(need|y:1)/.test(nav)&&!/TEACHER_HIDDEN=new Set\(\[[^\]]*'acil-plan:'/.test(nav),'Öğretmenler de planı görür.');
assert(/if\(name==='acil-plan'&&user\?\.uid\)return'read';/.test(read('js/app-loader.js')),'Rol kurallarında modül yazmasa da sayfa okunur.');
assert(/TIP='katPlanlari'/.test(ui)&&/if\(!S\.duzenler\)return;S\.geri/.test(ui),'Plan herkesin okuyabildiği koleksiyondadır; yönetim dışındakiler yazamaz.');
for(const f of ['acil-plan-core.js','acil-plan.js','acil-plan-word.js']){const v=new RegExp(`js/modules/${f.replace(/\./g,'\\.')}\\?v=\\d+`),k=(shell+ui).match(v)?.[0];assert(k&&sw.includes(`./${k}`),`${f} önbellekte aynı sürümle.`)}
assert(sw.includes('./'+ui.match(/data\/acil-plan\/metin\.json\?v=\d+/)[0]),'Plan metni çevrimdışı açılır.');
assert((read('js/modules/settings.js').match(/tur!=='acil-plan'/g)||[]).length===2,'İdari bilgiler kaydı planla karışmaz.');
assert(/kenarBosluk:10/.test(ui)&&css.includes('.ka-report .adp-kutu')&&!/style\.background|#[0-9a-f]{6}/i.test(ui),'Kenar boşluğu verilir; renkler tasarım sistemindedir.');
assert(sw.includes('./assets/fonts/carlito-regular.woff2')&&css.includes('font-family:AdpYazi')&&/yaziStili/.test(ui),'Kâğıdın yazı tipi uygulamayla gelir ve çıktıya gömülür.');
assert(/kodCacheFirst\(event\)\{const req=event\.request,cached=await caches\.match\(req,\{ignoreSearch:false\}\);/.test(sw),'Yeni kod eski sürüm stille açılmaz.');
console.log('Acil Durum Eylem Planı testleri tamam.');
