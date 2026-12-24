/* Koruk Asistan — Brifing özeti ve sunumu
 * Ayrı veri girişi yoktur: ikisi de tam dosyanın modelinden (brifing-core.js) kurulur; sayılar tam dosyada değişince burada da değişir.
 * Metinler burada kısaltılabilir: "ozet:<alan>" anahtarına yazılır, tam dosyadaki metin değişmez. "ozet-" listesindekiler özete ve sunuma girmez.
 * Özet: elden verilecek tek yaprak A4 (.brf-ozet). Sunum: 16:9 yatay sayfalar (.brf-slayt), tam ekran gösterici. Stil: css/design-system-base.css (.brf-*).
 */
(function(global){
'use strict';
if(global.BrifingOzet)return;
const C=global.BrifingCore,{esc,fold,sayi,slug}=C;
const H=(m,x={})=>({m:String(m??''),...x}),O={o:1},n0=v=>{const n=sayi(v);return Number.isFinite(n)?n:0},deger=c=>String((c?.a?c.a.v:c?.m)??'').trim();
const say=v=>v?String(v):'',bicim=v=>Number.isInteger(v)?String(v):v.toFixed(1).replace('.',',');

/* "Sorun yaşanmamaktadır", "başarı bulunmamaktadır" gibi satırlar bilgi taşımaz; özete girmez. */
const YOKLUK=/(bulunmam|bulunmuyor|yasanmam|yasanmiyor|kazanamam|kazanilmam|elde edilmem|olmamistir|\byoktur\b|^yok\b)/;
const KONU={sorun:/sorun|problem|sikinti/,oneri:/oneri|talep/,basari:/basari|derece|proje|odul|yarisma/};
const bosMu=(satir,tur)=>{const f=fold(satir);return!f||f==='0'||f==='-'||YOKLUK.test(f)&&(!KONU[tur]||KONU[tur].test(f)||f.length<8)};
const suz=(v,tur)=>String(v||'').split('\n').filter(x=>x.trim()&&!bosMu(x,tur)).join('\n');
const TESIS={derslik:'Derslik',kutuphane:'Kütüphane',atolye:'Atölye, laboratuvar, BT sınıfı',spor:'Spor salonu',konferans:'Çok amaçlı salon',depo:'Depo, ambar, arşiv',sosyal:'Sosyal faaliyet alanı',lojman:'Lojman',kantin:'Kantin'};
const KISALT=[[/^Okul\/Kurum Güvenliği$/,'Güvenlik'],[/^Okul\/Kurum Binası ile/,'Bina ile'],[/^Okul\/Kurum(un)?(da)? /,''],[/ ile İlgili Sorunlar$/,''],[/^Çözülemeyen Diğer Sorunlar$/,'Diğer sorunlar'],[/^Üst Makamlara Öneriler ve Cevapları$/,'Üst makamlara öneriler'],[/ Alanındaki Başarılar$/,''],[/ Yarışmalardaki Başarılar$/,' yarışmalar']];
const kisaAd=ad=>KISALT.reduce((s,[a,b])=>s.replace(a,b),String(ad||''));
/* Hazırlanan bölümler: [kimlik, ad] — içerik seçimi penceresindeki sıra */
const BOLUMLER=[['kimlik','Okul kimliği'],['kutu','Başlıca sayılar'],['ogrenci','Öğrenci sayıları'],['kadro','Yönetici, öğretmen ve personel'],['brans','Branş dağılımı (sunum)'],['tasima','Taşıma güzergâhları (sunum)'],['bina','Bina ve donanım'],['lgs','LGS net ortalamaları'],['yerlesme','Nitelikli liselere yerleşme'],['burs','Bursluluk sınavı'],['odul','Teşekkür ve takdir belgeleri']];

/* M: C.model sonucu, coz: aynı bağlamın C.cozucu'su */
function veri(M,coz){
 const gizli=new Set(coz.liste('ozet-')),bolum=k=>M.bolumler.find(b=>b.kod===k),md=(k,ad)=>bolum(k)?.maddeler.find(x=>x.id===`${k}/${slug(ad)}`);
 const tablo=x=>(x?.parca||[]).filter(p=>p.t==='tablo'),metin=x=>x?.parca?.[0]?.t==='metin'?x.parca[0].a:null,govde=p=>p?p.satir.filter(r=>!r.top):[];
 const ku=(ad,k,e)=>({ad,k:n0(k),e:n0(e),t:n0(k)+n0(e)}),satirKu=r=>ku(deger(r.c[0]),deger(r.c[1]),deger(r.c[2]));
 const topla=(ad,l)=>l.reduce((a,x)=>({ad,k:a.k+x.k,e:a.e+x.e,t:a.t+x.t}),{ad,k:0,e:0,t:0});
 const toplam=(ad,p)=>{const t=p?.satir.find(r=>r.top);return t?ku(ad,deger(t.c[1]),deger(t.c[2])):topla(ad,govde(p).map(satirKu))};
 /* öğrenciler */
 const ogrenci=[],tas=new Map(govde(tablo(md('V','Sınıflara Göre Taşımalı Eğitim Öğrenci Sayıları'))[0]).map(r=>[deger(r.c[0]),satirKu(r).t]));let alt='';
 for(const p of md('V','Sınıflara Göre Öğrenci Sayıları')?.parca||[]){
  if(p.t==='alt'){alt=fold(p.m);continue}
  if(/^ilkokul|^ortaokul/.test(alt)){ogrenci.push(...govde(p).map(satirKu));continue}
  let t=toplam(/^ozel/.test(alt)?'Özel eğitim':'Okul öncesi',p);
  /* okul öncesinde doğum tarihi yazılmamış ya da 6 yaşındaki çocuklar yaş satırlarında görünmez; kayıt toplamı esas alınır */
  if(/^okul/.test(alt)&&coz.guncel&&![3,4,5].some(y=>coz.elleVar(`ana:${y}:k`)||coz.elleVar(`ana:${y}:e`))){const d=coz.anlik.d||{},b=ku(t.ad,d['ana:top:k'],d['ana:top:e']);if(b.t>t.t)t=b}
  if(t.t)ogrenci.push(t);
 }
 for(const x of ogrenci)x.tas=tas.get(x.ad)||0;
 const ogrT={...topla('Toplam',ogrenci),tas:[...tas.values()].reduce((a,b)=>a+b,0)};
 /* kadro */
 const kadro=[],ekle=x=>{if(x.t)kadro.push(x);return x.t},per=govde(tablo(md('V','Diğer Personel Sayıları'))[0]).map(satirKu).filter(x=>x.t);
 ekle(toplam('Yönetici',tablo(md('V','Yönetici Sayısı'))[0]));let ogretmen=0;
 for(const [ad,m] of [['Okul öncesi öğretmeni','Okul Öncesi Öğretmeni Sayısı'],['Sınıf öğretmeni','Sınıf Öğretmeni Sayısı'],['Özel eğitim öğretmeni','Özel Eğitim Öğretmeni Sayısı'],['Branş öğretmeni','Genel Bilgi ve Meslek Dersleri Öğretmeni Sayısı']])ogretmen+=ekle(toplam(ad,tablo(md('V',m))[0]));
 per.forEach(ekle);
 const brans=govde(tablo(md('V','Branşlara Göre Öğretmen Sayısı (Yöneticiler Dâhil)'))[0]).map(satirKu).filter(x=>x.t).sort((a,b)=>b.t-a.t||a.ad.localeCompare(b.ad,'tr'));
 /* taşıma: güzergâh başına ilkokul + ortaokul */
 const yer=new Map();for(const p of tablo(md('V','Taşınan Yerleşim Yerine Göre Taşımalı Eğitim Öğrenci Sayısı')))for(const r of govde(p)){const l=r.c.slice(-2).map(c=>n0(deger(c))),ad=deger(r.c[0]);if(ad&&l[0]+l[1]){const o=yer.get(ad)||{ad,k:0,e:0,t:0};o.k+=l[0];o.e+=l[1];o.t+=l[0]+l[1];yer.set(ad,o)}}
 const tasima=[...yer.values()].sort((a,b)=>b.t-a.t);
 /* bina */
 const kendi=(kod,ad)=>govde(tablo(md(kod,ad))[0]).filter(r=>r.c.slice(1).some(c=>deger(c)));
 const bina=kendi('III','Binanın Özellikleri').map(r=>r.c.slice(1).map(deger)),donanim=kendi('III','Teknolojik Alt Yapı').map(r=>[deger(r.c[0]),deger(r.c[1])]).filter(x=>x[1]&&x[1]!=='0'),tesis=[],uzun=[];let derslik=0;
 for(const x of bolum('III')?.maddeler||[]){
  const a=metin(x);if(!a||bosMu(a.v,'tesis'))continue;if(a.k==='derslik')derslik=n0(a.v);
  if(String(a.v).length<=28&&!/\n/.test(a.v))tesis.push([TESIS[a.k]||kisaAd(x.ad),String(a.v).trim()]);else uzun.push([x,a]);
 }
 for(const r of kendi('III','Kurum Yerleşim Alanı').slice(0,1)){const v=deger(r.c[3]);if(v)tesis.push(['Toplam alan (m²)',v])}
 /* kısaltılabilir metinler */
 const metinler=[],yaz=(x,a,tur,ad)=>{const oto=suz(a.v,tur),b=coz.al(`ozet:${a.k}`,{oto});metinler.push({id:`metin:${a.k}`,tur,ad:ad||kisaAd(x.ad),a:b,kaynak:a.k,bos:!String(b.v).trim(),elle:coz.elleVar(b.k)})};
 uzun.forEach(([x,a])=>yaz(x,a,'tesis'));
 for(const x of bolum('VI')?.maddeler||[]){const a=metin(x);if(a)yaz(x,a,a.k==='s:oneri'?'oneri':'sorun')}
 for(const x of bolum('VII')?.maddeler||[]){const a=metin(x);if(a)yaz(x,a,'basari')}
 /* başarı tabloları: yalnız doldurulmuş yıllar */
 const dolu=l=>l.some(v=>v&&v!=='0'),satir=(ad)=>govde(tablo(md('VII',ad))[0]).map(r=>r.c.map(deger));
 const lgs=satir('Merkezi Sınav Başarıları').filter(c=>dolu(c.slice(2))).map(c=>[c[0],...c.slice(2)]);
 const yerlesme=satir('LGS Nitelikli Liselere Yerleşme Durumu').filter(c=>dolu(c.slice(2,10))).map(c=>[c[0],c[1],c[8],c[9],c[10]]);
 const burs=satir('Bursluluk Sınavı (İOKBS) Sonuçları').filter(c=>dolu(c.slice(1,11))).map(c=>[c[0],c[c.length-3],c[c.length-2],c[c.length-1]]);
 let yil='';const odul=satir('Ödüller, Teşekkür ve Takdir Belgeleri').map(c=>{if(/^\d{4}-\d{4}$/.test(c[0])){yil=c[0];c=c.slice(1)}return[`${yil} / ${c[0].replace('Dönem','dönem')}`,c[1],c[2],c[4],c[6]]}).filter(c=>dolu(c.slice(2))).slice(-4);
 /* kimlik */
 const kim=[['I','Adı','Okul adı'],['I','Kurum Kodu','Kurum kodu'],['I','Seviyesi / Türü','Seviyesi'],['I','Öğrenim Şekli','Öğrenim şekli'],['I','Hizmete Giriş Tarihi','Hizmete giriş'],['I','Telefon Numarası','Telefon'],['I','Elektronik Posta Adresi','E-posta'],['I','Adresi','Adres']].map(([k,m,ad])=>[ad,(metin(md(k,m))?.v||'').replace(/\s{2,}/g,' ').trim()]).filter(x=>x[1]);
 const mudur=deger(M.imza.c[2]);if(mudur)kim.splice(Math.min(1,kim.length),0,['Okul müdürü',mudur]);
 const kutu=[['Öğrenci',ogrT.t],['Öğretmen',ogretmen],['Diğer personel',per.reduce((a,x)=>a+x.t,0)],['Derslik',derslik],['Taşımalı öğrenci',ogrT.tas],['Derslik başına öğrenci',derslik&&ogrT.t?Math.round(ogrT.t/derslik*10)/10:0]].filter(x=>x[1]).map(([ad,v])=>({ad,v:bicim(v)}));
 const V={kimlik:kim,kutu,ogrenci,kadro,brans,tasima,bina:bina.length||tesis.length||donanim.length?[1]:[],lgs,yerlesme,burs,odul};
 const var_=Object.fromEntries(BOLUMLER.map(([k])=>[k,!!V[k].length]));
 const acik=k=>!gizli.has(k);for(const [k] of BOLUMLER)if(!acik(k))V[k]=[];
 return{...V,binalar:bina,tesis,donanim,ogrT,kadroT:topla('Toplam',kadro),mudur,metinler,metin:(...t)=>metinler.filter(x=>t.includes(x.tur)&&!x.bos&&acik(x.id)),
  secim:[...BOLUMLER.map(([id,ad])=>({id,ad,acik:acik(id),var:var_[id]})),...metinler.map(x=>({id:x.id,ad:x.ad,tur:x.tur,acik:acik(x.id),var:!x.bos||x.elle,elle:x.elle,kaynak:x.kaynak}))]};
}

/* ── ortak parçalar ── */
const T=(gen,bas,satir,top)=>C.tabloHtml({gen,bas:bas?[bas.map(x=>H(x))]:[],satir:[...satir.map(c=>({c:c.map((x,i)=>typeof x==='object'?x:H(x,i?O:{}))})),...(top?[{top:1,c:top.map((x,i)=>H(x,i?{o:1,b:1}:{b:1}))}]:[])]});
const ikili=(l,gen=[40,60])=>T(gen,null,l.map(([a,b])=>[H(a,{b:1}),H(b)]));
const ogrTablo=V=>{const t=V.ogrT.tas>0,s=x=>[x.ad,say(x.k)||'0',say(x.e)||'0',String(x.t),...(t?[say(x.tas)]:[])];return T(t?[30,16,16,18,20]:[40,20,20,20],['Sınıfı','Kız','Erkek','Toplam',...(t?['Taşımalı']:[])],V.ogrenci.map(s),s(V.ogrT))};
const kadroTablo=V=>{const s=x=>[x.ad,say(x.k)||'0',say(x.e)||'0',String(x.t)];return T([52,16,16,16],['Görevi','Kadın','Erkek','Toplam'],V.kadro.map(s),s(V.kadroT))};
const binaTablo=V=>T([26,20,30,24],['Bina yapısı','Kat','Isınma','Hizmete giriş'],V.binalar.map(b=>[b[0],b[1],b[2],b[4]]));
const LGS_BAS=['Yıl','Öğrenci','Türkçe','Matematik','Fen','Yabancı dil','Din K.','İnkılap T.'],lgsTablo=V=>T([15,11,11,14,9,14,11,15],LGS_BAS,V.lgs);
const yerTablo=V=>T([24,19,19,19,19],['Yıl','Sınava giren','Nitelikli liseye yerleşen','Yerel yerleşen','Oran'],V.yerlesme);
const bursTablo=V=>T([28,24,24,24],['Yıl','Katılan','Kazanan','Oran'],V.burs);
const odulTablo=V=>T([36,16,16,16,16],['Dönem','Öğrenci','Teşekkür','Takdir','Onur'],V.odul);
const metinHtml=x=>`<div class="brf-oz-m"><b>${esc(x.ad)}</b>${C.alan(x.a,'div','brf-metin')}</div>`;
const kutular=V=>`<div class="brf-kutular">${V.kutu.map(x=>`<div class="brf-kutu"><b>${esc(x.v)}</b><span>${esc(x.ad)}</span></div>`).join('')}</div>`;

/* ── özet ── */
const bas=t=>`<div class="brf-oz-bas">${esc(t)}</div>`;
const yanYana=l=>{l=l.filter(Boolean);return l.length>1?`<div class="brf-iki">${l.map(x=>`<div>${x}</div>`).join('')}</div>`:l[0]||''};
/* Özetin parçaları: {h, bag: sonrakinden ayrılmaz} */
function ozetParcalari(M,V){
 const l=[],koy=(h,o={})=>{if(h)l.push({h,...o})},bolum=(ad,t)=>t?bas(ad)+t:'';
 if(V.kutu.length)koy(kutular(V));
 if(V.kimlik.length){const y=Math.ceil(V.kimlik.length/2);koy(bas('Okul kimliği')+yanYana([ikili(V.kimlik.slice(0,y),[30,70]),V.kimlik.length>y?ikili(V.kimlik.slice(y),[30,70]):'']))}
 koy(yanYana([bolum('Öğrenci sayıları',V.ogrenci.length&&ogrTablo(V)),bolum('Yönetici, öğretmen ve personel',V.kadro.length&&kadroTablo(V))]));
 if(V.bina.length){const sol=[V.binalar.length?binaTablo(V):'',V.tesis.length?ikili(V.tesis,[66,34]):''].filter(Boolean).join('<div class="brf-oz-ara"></div>');koy(bas('Bina ve donanım')+yanYana([sol,V.donanim.length?T([72,28],['Araç ve gereç','Sayısı'],V.donanim):'']))}
 V.metin('tesis').forEach(x=>koy(metinHtml(x)));
 for(const [ad,t] of [['Sorunlar ve öneriler',['sorun','oneri']],['Başarılar ve projeler',['basari']]]){
  if(t[0]==='basari'){const tab=[V.lgs.length?bas('LGS net ortalamaları')+lgsTablo(V):'',yanYana([V.yerlesme.length&&bas('Nitelikli liselere yerleşme')+yerTablo(V),V.burs.length&&bas('Bursluluk sınavı (İOKBS)')+bursTablo(V)]),V.odul.length?bas('Teşekkür ve takdir belgeleri')+odulTablo(V):''];tab.forEach(h=>koy(h))}
  const m=V.metin(...t);if(m.length){koy(bas(ad),{bag:1});m.forEach(x=>koy(metinHtml(x)))}
 }
 koy(C.imzaHtml(M.imza));return l;
}
/* o: brifing.js ölçeri. Tek yaprağa (iki sayfa) sığan en ferah aralık seçilir; ardından her sayfanın aralığı sayfayı dolduracak kadar açılır. */
function ozetSayfalari(M,V,o,Hy){
 const l=ozetParcalari(M,V),yerlestir=k=>{const s=[[]];let h=0;l.forEach((x,i)=>{const b=o.olc(x.h,k),g=x.bag&&l[i+1]?b+o.olc(l[i+1].h,k):b;if(s[s.length-1].length&&h+g>Hy){s.push([]);h=0}s[s.length-1].push(x.h);h+=b});return s};
 let s;for(const k of [1.3,1.1,.95,.8,.65]){s=yerlestir(k);if(s.length<=2)break}
 const u={okul:M.ust.okul,ad:`${M.yil} EĞİTİM VE ÖĞRETİM YILI BRİFİNG ÖZETİ`};
 return s.map((x,i)=>{const g=x.join('');return C.sayfaHtml(u,g,i+1,{sinif:'brf-ozet',olcek:Math.min(1.7,o.olcek(g,Hy))})});
}

/* ── sunum ── */
const G=ad=>`<i class="brf-g brf-g--${ad}" aria-hidden="true"></i>`;
const slayt=(M,ad,ic,no,top,y=1)=>`<section class="brf-sayfa brf-slayt" data-no="${no}" style="--brf-y:${y}"><div class="brf-sl-ust">${G('meb')}<div><b>${esc(ad)}</b><span>${esc(M.ust.okul.v)}</span></div>${G('okul')}</div><div class="brf-sl-govde"><div class="brf-sl-ic">${ic}</div></div><div class="brf-altlik"><span>${no} / ${top}</span></div></section>`;
const kapakSlayt=(M,V)=>{const f=M.kapak.foto;return`<section class="brf-sayfa brf-slayt brf-sl-kapak" data-no="1"><div class="brf-sl-yazi"><div class="brf-sl-logo">${G('meb')}${G('okul')}</div><small>${esc(M.kapak.tc)} ${esc(M.kapak.il.v)}</small><div class="brf-sl-okul">${esc(M.ust.okul.v)}</div><strong>Okul Brifingi</strong><p>${esc(M.yil)} Eğitim ve Öğretim Yılı${V.mudur?`<br>${esc(V.mudur)}`:''}</p></div><div class="brf-sl-resim">${f?`<img src="${esc(f)}" alt="Okul binası">`:G('okul')}</div></section>`};
/* Kız–erkek yığılmış sütunlar; sayılar sütunun üstünde ve içinde yazar. */
function sutunlar(l){const en=Math.max(...l.map(x=>x.t),1),mm=v=>(72*v/en).toFixed(1);return`<div class="brf-gr"><div class="brf-gr-ac"><span class="brf-gr-k">Kız</span><span class="brf-gr-e">Erkek</span></div><div class="brf-gr-l">${l.map(x=>`<div><b>${x.t}</b>${['e','k'].map(g=>x[g]?`<i class="brf-gr-${g}" style="height:${mm(x[g])}mm">${72*x[g]/en>=6?x[g]:''}</i>`:'').join('')}<span>${esc(x.ad.replace('. Sınıf','.'))}</span></div>`).join('')}</div></div>`}
const cubuklar=l=>{const en=Math.max(...l.map(x=>x.t),1);return`<div class="brf-cb">${l.map(x=>`<div><span>${esc(x.ad)}</span><i><u style="width:${(x.t/en*100).toFixed(1)}%"></u></i><b>${x.t}</b></div>`).join('')}</div>`};
const ucKutu=l=>`<div class="brf-kutular brf-kutular--dik">${l.map(([ad,v])=>`<div class="brf-kutu"><b>${esc(v)}</b><span>${esc(ad)}</span></div>`).join('')}</div>`;
/* sig(html) → en büyük yazı ölçeği (sığmıyorsa 0) */
function slaytlar(M,V,sig){
 const l=[],koy=(ad,ic,y=0)=>{if(ic)l.push({ad,ic,y:y||sig(slayt(M,ad,ic,1,1))||.55})};
 const uzun=(ad,m)=>{if(!m.length)return;const ic=m.map(metinHtml).join(''),y=sig(slayt(M,ad,ic,1,1));if(y>=.8||m.length===1)l.push({ad,ic,y:y||.55});else{const o=Math.ceil(m.length/2);uzun(ad,m.slice(0,o));uzun(ad,m.slice(o))}};
 if(V.kimlik.length)koy('Okulumuz',ikili(V.kimlik,[26,74]));
 if(V.kutu.length)koy('Sayılarla okulumuz',kutular(V),1);
 if(V.ogrenci.length)koy('Öğrenci sayıları',`<div class="brf-sl-iki">${sutunlar(V.ogrenci)}${ucKutu([['Kız',V.ogrT.k],['Erkek',V.ogrT.e],['Toplam',V.ogrT.t]])}</div>`,1);
 if(V.kadro.length)koy('Yönetici, öğretmen ve personel',kadroTablo(V));
 if(V.brans.length)koy('Branşlara göre öğretmenler',cubuklar(V.brans));
 if(V.tasima.length)koy('Taşımalı eğitim',`<div class="brf-sl-iki">${cubuklar(V.tasima)}${ucKutu([['Taşımalı öğrenci',V.ogrT.tas||V.tasima.reduce((a,x)=>a+x.t,0)],['Güzergâh',V.tasima.length]])}</div>`);
 const ara='<div class="brf-oz-ara"></div>',binaIc=V.bina.length?[V.binalar.length?binaTablo(V):'',yanYana([V.tesis.length?ikili(V.tesis,[74,26]):'',V.donanim.length?T([76,24],['Araç ve gereç','Sayısı'],V.donanim):''])].filter(Boolean).join(ara):'',tesis=V.metin('tesis');
 /* kısa metinler tablonun altına sığıyorsa ayrı sayfa açılmaz */
 if(binaIc&&tesis.length&&sig(slayt(M,'Bina ve donanım',binaIc+tesis.map(metinHtml).join(''),1,1))>=.8)koy('Bina ve donanım',binaIc+tesis.map(metinHtml).join(''));else{koy('Bina ve donanım',binaIc);uzun('Bina ve güvenlik',tesis)}
 const sinav=[V.lgs.length&&['LGS net ortalamaları',lgsTablo(V)],V.yerlesme.length&&['Nitelikli liselere yerleşme',yerTablo(V)],V.burs.length&&['Bursluluk sınavı (İOKBS)',bursTablo(V)],V.odul.length&&['Teşekkür ve takdir belgeleri',odulTablo(V)]].filter(Boolean);
 while(sinav.length){let n=sinav.length;const ic=k=>k===1?sinav[0][1]:sinav.slice(0,k).map(x=>bas(x[0])+x[1]).join('');while(n>1&&sig(slayt(M,'x',ic(n),1,1))<.9)n--;koy(n>1?'Sınav ve belge başarıları':sinav[0][0],ic(n));sinav.splice(0,n)}
 uzun('Başarılar ve projeler',V.metin('basari'));uzun('Sorunlar ve öneriler',V.metin('sorun','oneri'));
 return[kapakSlayt(M,V),...l.map((x,i)=>slayt(M,x.ad,x.ic,i+2,l.length+1,x.y))];
}

/* ── tam ekran gösterici ── role="dialog" + data-close: Android geri tuşu kabuk tarafından Kapat düğmesine çevrilir */
let acik=null;
function sun(sayfalar,bas_=0){
 acik?.();const p=document.createElement('div');p.className='brf-sunum';p.tabIndex=-1;p.setAttribute('role','dialog');p.setAttribute('aria-modal','true');p.setAttribute('aria-label','Brifing sunumu');
 p.innerHTML='<div class="ka-report brf-sunum-sahne"></div><div class="brf-sunum-arac"><button type="button" data-on aria-label="Önceki sayfa">‹</button><span role="status"></span><button type="button" data-ile aria-label="Sonraki sayfa">›</button><button type="button" data-close aria-label="Sunumu kapat">×</button></div>';
 document.body.appendChild(p);const sahne=p.firstChild,no=p.querySelector('span');let i=-1,gizle=0,dokun=null;
 const olcek=()=>{const e=sahne.firstElementChild;if(!e)return;e.style.zoom=1;const k=Math.min(p.clientWidth/e.offsetWidth,p.clientHeight/e.offsetHeight);e.style.zoom=k};
 const git=n=>{n=Math.max(0,Math.min(sayfalar.length-1,n));if(n===i)return;i=n;sahne.innerHTML=`<div class="brf-sunum-kagit">${sayfalar[i]}</div>`;no.textContent=`${i+1} / ${sayfalar.length}`;olcek()};
 const goster=()=>{p.removeAttribute('data-sakin');clearTimeout(gizle);gizle=setTimeout(()=>p.setAttribute('data-sakin',''),2500)};
 const tus=e=>{const k=e.key;if(['ArrowRight','ArrowDown','PageDown',' ','Enter'].includes(k))git(i+1);else if(['ArrowLeft','ArrowUp','PageUp','Backspace'].includes(k))git(i-1);else if(k==='Home')git(0);else if(k==='End')git(sayfalar.length-1);else if(k==='Escape')kapat();else return;e.preventDefault();e.stopPropagation()};
 const tam=()=>{if(tamdi&&!document.fullscreenElement)kapat();else olcek()};let tamdi=false;
 const kapat=()=>{if(!acik)return;acik=null;clearTimeout(gizle);document.removeEventListener('keydown',tus,true);global.removeEventListener('resize',olcek);document.removeEventListener('fullscreenchange',tam);if(document.fullscreenElement===p)document.exitFullscreen?.().catch(()=>{});p.remove()};
 acik=kapat;document.addEventListener('keydown',tus,true);global.addEventListener('resize',olcek);document.addEventListener('fullscreenchange',tam);
 p.addEventListener('pointermove',goster);
 p.addEventListener('pointerdown',e=>{dokun={x:e.clientX,y:e.clientY}});
 p.addEventListener('click',e=>{goster();const b=e.target.closest('button');if(b){if('close' in b.dataset)kapat();else git(i+('ile' in b.dataset?1:-1));return}const dx=dokun?e.clientX-dokun.x:0;if(Math.abs(dx)<40)git(i+(e.clientX<p.clientWidth*.3?-1:1))});
 /* parmakla kaydırma: sola kaydırınca sonraki sayfa */
 p.addEventListener('pointerup',e=>{if(!dokun||e.target.closest('button'))return;const dx=e.clientX-dokun.x;if(Math.abs(dx)>=40)git(i+(dx<0?1:-1))});
 git(bas_);goster();p.focus();p.requestFullscreen?.().then(()=>{tamdi=true;olcek();return screen.orientation?.lock?.('landscape')}).catch(()=>{});
 return kapat;
}
global.BrifingOzet={veri,suz,ozetParcalari,ozetSayfalari,slaytlar,sun,kapat:()=>acik?.()};
})(window);
