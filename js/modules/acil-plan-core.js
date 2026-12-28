/* Koruk Asistan — Acil Durum Eylem Planı: saf mantık (ekrandan bağımsız, testlenir)
 * Planın değişmeyen metni data/acil-plan/metin.json dosyasındadır; okula özel bilgiler (okul adı, ekipler, telefonlar, tarihler) tek sayfalık formdan gelir ve metindeki {{alan}} yerlerine yazılır.
 *
 * Bir bilginin değeri şu sırayla bulunur:
 *  1) elle:  o öğretim yılının planında yazılan değer,
 *  2) miras: önceki yılın planındaki değer (yıla bağlı tarihler hariç),
 *  3) oto:   uygulama kayıtları (okul adı, il, müdür, müdür yardımcısı),
 *  4) hazır: okulun gönderdiği belgedeki değer (yalnız kendi okulunda) ya da genel varsayılan.
 * Kayıt: oy_idariBilgiler/acil-plan-<yıl> → { tur:'acil-plan', yil, elle:{anahtar:değer|null}, kaydeden, kayitZamani }. null = elle yazılan değer kaldırıldı.
 * Anahtarlar: f:<alan> (form) · ekip:<ekip> ve telefon (liste) · m:<öğe>[…] (belge üzerinde değiştirilen metin; '' = metin silindi).
 * Yüklenen krokiler: oy_idariBilgiler/acil-plan-gorsel-<kimlik> → { tur:'acil-plan', yer:'kat'|'toplanma'|'kapak', ad, resim }.
 * Ekran: acil-plan.js · Word: acil-plan-word.js · Kâğıt stili: css/design-system-base.css (.adp-*, ortak kâğıt .brf-*).
 */
(function(global){
'use strict';
if(global.AcilPlanCore)return;
const K=global.BrifingCore;if(!K)throw new Error('Acil Durum Eylem Planı için brifing-core.js gerekli.');
const {esc,fold,egitimYili,yillar}=K,arr=v=>Array.isArray(v)?v:[],dolu=v=>v!==undefined&&v!==null&&String(v).trim()!=='';
const TUR='acil-plan',belgeKimligi=yil=>`${TUR}-${yil}`,gorselKimligi=id=>`${TUR}-gorsel-${id}`,NOKTA='……………………';
const buyuk=s=>String(s??'').toLocaleUpperCase('tr');

/* ── form alanları: [anahtar, ad, ipucu] ── */
const GRUPLAR=[
 {id:'kurum',ad:'Kurum bilgileri',alan:[['okul','Okulun adı','Örnek: Koruk İlk-Ortaokulu'],['il','İl'],['universite','İldeki üniversite','Kriz heyetinde yer alır']]},
 {id:'belge',ad:'Belge bilgileri',alan:[['belgeNo','Doküman No'],['belgeTarih','Doküman tarihi','GG.AA.YYYY'],['revNo','Revizyon No'],['revTarih','Revizyon tarihi','Boşsa noktalı çıkar'],['kapakYil','Kapaktaki yıl'],['kapakTarih','Hazırlanma tarihi','Örnek: Ocak 2026'],['gecerlilik','Geçerlilik tarihi','GG/AA/YYYY']]},
 {id:'onay',ad:'Hazırlayanlar ve onay',alan:[['kulupAd','Afete Hazırlık Kulübü öğretmeni',,'kisi'],['kulupUnvan','Görevi'],['vekilAd','İşveren vekili',,'kisi'],['vekilUnvan','Görevi'],['isverenAd','İşveren',,'kisi'],['isverenUnvan','Görevi'],['onayTarih','Onay tarihi']]}
];
const TEL_ALAN=[['dahiliTel','Dahili telefon','Müdahale tablolarında yer alır'],['disTel','Dış telefon'],['sivilTel','Sivil savunma telefonu'],['zehirTel','Ulusal Zehir Danışma hattı']];
const TATBIKAT=[['tatbikatSaat','Deprem tatbikatının saati'],['tatbikatBuyukluk','Varsayılan deprem büyüklüğü']];
/* Yeni yıla taşınmayan alanlar */
const YILLIK=new Set(['kapakYil','kapakTarih','onayTarih','belgeTarih','revTarih']);
const EKIPLER=[
 {id:'koordinator',ad:'ACİL DURUM KOORDİNATÖRLERİ',kisa:'Acil durum koordinatörleri',uye:'Acil Durum Koordinatörü Üyesi',en:6},
 {id:'sondurme',ad:'SÖNDÜRME EKİBİ LİSTESİ',kisa:'Söndürme ekibi',uye:'Söndürme Ekibi Üyesi',en:6},
 {id:'kurtarma',ad:'KURTARMA EKİBİ LİSTESİ',kisa:'Kurtarma ekibi',uye:'Kurtarma Ekibi Üyesi',en:6},
 {id:'koruma',ad:'KORUMA EKİBİ LİSTESİ',kisa:'Koruma ekibi',uye:'Koruma Ekibi Üyesi',en:4},
 {id:'ilkyardim',ad:'İLK YARDIM EKİBİ LİSTESİ',kisa:'İlk yardım ekibi',uye:'İlk Yardım Ekibi Üyesi',en:5},
 {id:'enerji',ad:'ENERJİ KAYNAKLARI MÜDAHALE EKİBİ LİSTESİ',kisa:'Enerji kaynakları müdahale ekibi',uye:'Enerji Kaynakları Müdahale Ekip Üyesi',en:2}
];
const ILK_GOREV={koordinator:['Acil Durum Koordinatörü','Acil Durum Koordinatör Yrd.'],sondurme:['Söndürme Ekibi Lideri'],kurtarma:['Kurtarma Ekibi Lideri'],koruma:['Koruma Ekibi Lideri'],ilkyardim:['İlk Yardım Ekibi Lideri'],enerji:['Enerji Kaynakları Müdahale Ekip Lideri']};
/* Okulun gönderdiği belgedeki görevliler. Depo herkese açık olduğundan ad yazılmaz: her değer kişinin adının izidir (kisiIzi) ve öğretmen/personel kayıtlarında karşılığı bulununca ad oradan gelir. */
const HAZIR_EKIP={
 koordinator:['37c214dd','814879a4','7abd96ff','dcda0cb7','840422ba','dcfd5310'],sondurme:['37c214dd','dcfd5310','17b8a312','dcda0cb7'],kurtarma:['814879a4','15160622','05583578'],
 koruma:['7abd96ff','99f51be8','3f591e3b'],ilkyardim:['@mudur','840422ba','58431ede'],enerji:['dcda0cb7','dcfd5310']
};
const HAZIR={okul:'Koruk İlk-Ortaokulu',universite:'Fırat Üniversitesi',kulupAd:'7abd96ff'},HAZIR_YIL={'2026-2027':{belgeTarih:'15.08.2026',kapakTarih:'Ocak 2026'}};
const VARSAYILAN={belgeNo:'1',revNo:'1',gecerlilik:'01/01/2032',tatbikatSaat:'09.45',tatbikatBuyukluk:'7,3',zehirTel:'0800 314 79 00, 0312 433 70 01',kulupUnvan:'Afete Hazırlık Kulübü Danışman Öğretmeni',vekilUnvan:'Müdür Yardımcısı',isverenUnvan:'Okul Müdürü'};
const TELEFONLAR=[['İtfaiye','112'],['Afet ve Acil Durum Müdürlüğü (AFAD)','112'],['Ambulans','112'],['Devlet Hastanesi – Santral',''],['Devlet Hastanesi – Kriz Masası',''],['Polis','112'],['İl Emniyet Müdürlüğü',''],['Kolluk Görevlisi',''],['Koordinasyon Görevlisi',''],['Jandarma','112'],['UZEM – Ulusal Zehir Danışma Merkezi','114'],['Doğalgaz Acil','187'],['İl/İlçe Millî Eğitim Müdürlüğü',''],['Acil Durum Koordinatörü',''],['Acil Durum Koordinatör Yardımcısı','']];

function kisiIzi(ad){let h=0x811c9dc5;for(const b of new TextEncoder().encode(fold(ad)))h=Math.imul(h^b,0x01000193)>>>0;return h.toString(16).padStart(8,'0')}
/* Uygulama kayıtlarındaki kişiler: [{ad,unvan,iz}] (öğretmenler, sonra personel) */
function kisiler({ogretmenler=[],personel=[],mudurId='',adBicimi=x=>x}={}){
 const l=[],var_=new Set(),koy=(ad,unvan)=>{ad=adBicimi(String(ad||'').replace(/\s+/g,' ').trim());const iz=kisiIzi(ad);if(!ad||var_.has(iz))return;var_.add(iz);l.push({ad,unvan,iz})};
 const adi=t=>`${t.ad||''} ${t.soyad||''}`.trim()||t.adSoyad||'';
 for(const t of arr(ogretmenler))if(t&&t.aktif!==false)koy(adi(t),String(t.unvan||'').trim()||(mudurId&&String(t.id)===String(mudurId)?'Okul Müdürü':'Öğretmen'));
 for(const p of arr(personel))if(p&&p.aktif!==false)koy(adi(p),String(p.gorev||p.unvan||'Personel').trim());
 return l;
}
/* Uygulama kayıtlarından gelen form değerleri */
function otomatik({okulAdlari={},il='',mudur='',kisi=[],tohum=false}={},yil=egitimYili()){
 const o={il:String(il||'').trim(),isverenAd:mudur,vekilAd:kisi.find(k=>/müdür (yardımcısı|yrd)/i.test(k.unvan)||/mudur (yardimci|yrd)/.test(fold(k.unvan)))?.ad||'',kapakYil:String(parseInt(yil,10)),onayTarih:`…../09/${parseInt(yil,10)}`};
 if(o.il)o.il=o.il.charAt(0).toLocaleUpperCase('tr')+o.il.slice(1).toLocaleLowerCase('tr');
 if(!tohum)o.okul=K.birlesikAd(okulAdlari.ilkokul,okulAdlari.ortaokul,' / ');
 return Object.fromEntries(Object.entries(o).filter(([,v])=>dolu(v)));
}

/* b: {yil, kayitlar:[…], oto, kisi, tohum} */
function cozucu(b){
 const yil=b.yil,harita=new Map(arr(b.kayitlar).filter(x=>/^acil-plan-\d{4}-\d{4}$/.test(x?.id||'')).map(x=>[String(x.id||'').slice(TUR.length+1),x.elle||{}])),kendi=harita.get(yil)||{};
 const onceki=[...harita.keys()].filter(y=>y<yil).sort().reverse().map(y=>harita.get(y)),izli=new Map(arr(b.kisi).map(k=>[k.iz,k])),yok=new Set();
 const miras=k=>{for(const e of onceki)if(e[k]!==undefined&&e[k]!==null)return e[k]};
 const kisiBul=iz=>{if(iz==='@mudur')return b.oto?.isverenAd?izli.get(kisiIzi(b.oto.isverenAd))||{ad:b.oto.isverenAd,unvan:'Okul Müdürü'}:null;const k=izli.get(iz);if(!k&&izli.size)yok.add(iz);return k};
 const hazir=a=>{
  const oto=b.oto?.[a];if(dolu(oto))return{v:oto,s:'oto'};
  const t=b.tohum?(HAZIR_YIL[yil]?.[a]??HAZIR[a]):undefined;if(dolu(t))return a.endsWith('Ad')?{v:kisiBul(t)?.ad||'',s:'oto'}:{v:t,s:'hazir'};
  return dolu(VARSAYILAN[a])?{v:VARSAYILAN[a],s:'hazir'}:{v:'',s:'bos'};
 };
 const alan=a=>{const k=`f:${a}`,h=hazir(a);if(kendi[k]!==undefined&&kendi[k]!==null)return{k,v:String(kendi[k]),s:'elle',ilk:h.v};const m=YILLIK.has(a)?undefined:miras(k);return m!==undefined?{k,v:String(m),s:'miras',ilk:h.v}:{k,...h,ilk:h.v}};
 const hazirListe=ad=>{
  if(ad==='telefon')return TELEFONLAR.map(([yer,tel])=>({yer,tel}));
  const e=EKIPLER.find(x=>`ekip:${x.id}`===ad);if(!e)return[];
  const izler=b.tohum?HAZIR_EKIP[e.id]:e.id==='koordinator'||e.id==='sondurme'?[kisiIzi(b.oto?.vekilAd||'')]:[];
  return Array.from({length:e.en},(_,i)=>{const k=izler[i]?kisiBul(izler[i]):null;return{ad:k?.ad||'',gorev:ILK_GOREV[e.id][i]||e.uye,unvan:k?.unvan||''}});
 };
 const liste=ad=>{const v=Array.isArray(kendi[ad])?kendi[ad]:miras(ad);return Array.isArray(v)?v:hazirListe(ad)};
 return{kendi,alan,liste,elleListe:ad=>Array.isArray(kendi[ad]),metin:k=>{const v=kendi[k]??miras(k);return typeof v==='string'?v:undefined},
  /* Belgedeki görevlilerden uygulama kaydında karşılığı bulunmayanların sayısı (elle doldurulmamış listelerde) */
  bulunamayan(){yok.clear();EKIPLER.forEach(e=>liste(`ekip:${e.id}`));return yok.size}};
}

/* ── metin: {{alan}} yerleri ve **kalın** ── */
const YER=/\{\{(\w+)\}\}/g,SAYFA='\u2060#\u2060';
const yerDeger=(ad,c)=>{if(ad==='sayfaSayisi')return SAYFA;if(ad==='OKUL')return buyuk(c.alan('okul').v)||NOKTA;return c.alan(ad).v||NOKTA};
const doldur=(m,c)=>String(m).replace(YER,(_,ad)=>yerDeger(ad,c));
const bicim=s=>esc(s).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>');
/* Belge üzerinde düzenlenen metni şablona çevirir: şablondaki alanların görünen değerleri yeniden {{alan}} olur; böylece form değişince metin de değişir. */
function sablonaCevir(yeni,sablon,c,sayfa=0){
 let son='',i=0;const s=String(yeni);
 for(const [yer,ad] of String(sablon).matchAll(YER)){const v=ad==='sayfaSayisi'?String(sayfa):yerDeger(ad,c),j=v?s.indexOf(v,i):-1;if(j<0)continue;son+=s.slice(i,j)+yer;i=j+v.length}
 return son+s.slice(i);
}

/* ── belge modeli ── → [{t, …, birimler}] : her öğe sayfaya yerleşen birimlere çevrilir */
function belge(metin,c,{gorseller=[],kaynak=x=>x}={}){
 const sablon=new Map(),birim=[],ic=[];
 const al=(k,ilk)=>{const e=c.metin(k),v=e??ilk;sablon.set(k,{sablon:v,ilk,elle:e!==undefined});return v};
 const alanH=(k,ilk,et='span',sinif='')=>{const v=al(k,ilk);return`<${et} class="brf-a${c.metin(k)!==undefined?' brf-a--elle':''}${sinif?' '+sinif:''}" data-k="${esc(k)}">${bicim(doldur(v,c))}</${et}>`};
 const listeH=(ad,i,kol,v,et='td',sinif='')=>`<${et} class="brf-a${sinif?' '+sinif:''}" data-k="${esc(`${ad}:${i}:${kol}`)}">${bicim(v)}</${et}>`;
 const kenar=(i,n,j,m)=>`${j===m-1?' brf-sag':''}${i===n-1?' brf-dip':''}`;
 const tablo=(gen,bas,satir,{sinif=''}={})=>{const t=gen.reduce((a,b)=>a+b,0),n=satir.length;return`<table class="brf-t${sinif}"><colgroup>${gen.map(g=>`<col style="width:${(g/t*100).toFixed(2)}%">`).join('')}</colgroup><thead><tr>${bas.map((x,j)=>`<th class="brf-o${kenar(0,n?2:1,j,bas.length)}">${bicim(doldur(x,c))}</th>`).join('')}</tr></thead><tbody>${satir.map((r,i)=>`<tr class="${i%2?'brf-cift':''}">${r(i,n)}</tr>`).join('')}</tbody></table>`};
 const baslikH=(k,ilk,et)=>ilk||c.metin(k)?`<div class="adp-tab-ad" data-et="${et}">${alanH(k,ilk)}</div>`:'';
 const icKoy=(ad,d,no,capa)=>ic.push({ad,d,no,capa});
 for(const o of metin.ogeler){
  const k=`m:${o.id}`;
  if(o.t==='h'){
   if(al(k,o.m)==='')continue;const capa=`c${ic.length}`,gor=doldur(al(k,o.m),c).replace(/\*\*/g,'');
   if(o.d<4)icKoy(gor,o.d,o.no,capa);
   birim.push({capa,yeni:!!o.yeni,kal:true,bas:o.d,html:o.d===1?`<div class="brf-bolum${o.no?'':' adp-nosuz'}" data-capa="${capa}">${o.no?`<div class="brf-bolum-no">${o.no}</div>`:''}<div class="brf-bolum-ad">${alanH(k,o.m)}</div></div>`:`<div class="adp-h adp-h${o.d}${o.orta?' adp-orta':''}" data-capa="${capa}">${o.no?`<b>${o.no}.</b>`:''}${alanH(k,o.m)}</div>`});
  }else if(o.t==='p'){if(al(k,o.m)!=='')birim.push({html:`<div class="adp-p">${alanH(k,o.m,'div')}</div>`})}
  else if(o.t==='l'){if(al(k,o.m)!=='')birim.push({html:`<div class="adp-l${o.sv?' adp-l--alt':''}"><i>${esc(o.i)}</i>${alanH(k,o.m,'div')}</div>`})}
  else if(o.t==='t'){
   const satir=o.satir.map((r,i)=>[i,r]),capa=`c${ic.length}`;if(o.ad)icKoy(`${doldur(al(`${k}:ad`,o.ad),c)} (TABLO)`,3,'',capa);
   const sar=(l,devam)=>`<div class="adp-tab"${o.ad&&!devam?` data-capa="${capa}"`:''}>${devam?'':baslikH(`${k}:ad`,o.ad||'','tablo')}${tablo(o.gen,o.bas,l.map(([i,r])=>(y,n)=>r.map((h,j)=>alanH(`${k}:${i}:${j}`,h,'td',`${o.orta||o.bas.length===3&&j?'brf-o':''}${kenar(y,n,j,r.length)}`)).join('')),{sinif:' adp-t'})}</div>`;
   birim.push({parca:satir,sar,html:sar(satir),sec:'tbody>tr'});
  }else if(o.t==='s'){
   const capa=`c${ic.length}`;icKoy(`${doldur(al(`${k}:ad`,o.ad),c)} (ŞEMA)`,3,'',capa);let n=0;
   const kutu=(m,dalda)=>{
    const no=n++;return m.split('\n').some(x=>x.includes('|'))&&m.split('\n').length>1?m.split('\n').map((x,i)=>tekKutu(x,`${k}:${no}.${i}`,dalda)).join(''):tekKutu(m,`${k}:${no}`,dalda)};
   const tekKutu=(m,kk,dalda)=>{const tur=m[0]==='?'?'soru':m[0]==='!'?'acil':'',x=tur?m.slice(1):m,[y,sor]=x.split('|');return`<div class="adp-kutu${tur?` adp-kutu--${tur}`:''}${dalda?' adp-kutu--dal':''}">${alanH(kk,y,'div')}${sor?`<small>${alanH(`${kk}s`,sor)}</small>`:''}</div>`};
   const satir=o.satir.map((r,i)=>{
    const onceDal=i>0&&o.satir[i-1].dal,onceEt=i>0&&o.satir[i-1].et||'';
    const ok=i&&!(r.dal&&onceDal)?`<div class="adp-ok">${onceEt?`<b>${esc(onceEt)}</b>`:''}<i>▼</i></div>`:i?'<div class="adp-ok adp-ok--bos"></div>':'';
    let h;if(r.dal)h=`<div class="adp-dal" style="--adp-n:${r.dal.length}">${r.dal.map(([e,l])=>`<div class="adp-kol">${e?`<div class="adp-kol-ad">${alanH(`${k}:${n++}`,e)}</div>`:''}${l.map((m,j)=>`${j?'<div class="adp-ok"><i>▼</i></div>':''}${kutu(m,true)}`).join('')}</div>`).join('')}</div>`;
    else{const m=typeof r==='string'?r:r.k,y=r.yan;h=y?`<div class="adp-yan"><div>${kutu(m)}</div><div class="adp-yan-ok">${y[0]?`<b>${esc(y[0])}</b>`:''}<i>►</i></div><div>${kutu(y[1],true)}</div></div>`:`<div class="adp-tek">${kutu(m)}</div>`}
    return`<div class="adp-sr">${ok}${h}</div>`;
   });
   const sar=(l,devam)=>`<div class="adp-sema"${devam?'':` data-capa="${capa}"`}>${devam?'':baslikH(`${k}:ad`,o.ad,'sema')}${l.join('')}</div>`;
   birim.push({parca:satir,sar,html:sar(satir),sec:':scope>.adp-sr',butun:true});
  }else if(o.t==='ekip'){
   const e=EKIPLER.find(x=>x.id===o.k),l=c.liste(`ekip:${e.id}`);
   birim.push({html:`<div class="adp-tab"><div class="adp-tab-ad" data-et="tablo"><span>${e.ad}</span></div>${tablo([14,58,66,34,24],['SIRA NO','ADI SOYADI','GÖREVİ','ÜNVANI','İMZA'],l.map((r,i)=>(y,n)=>`<td class="brf-o brf-b${kenar(y,n,0,5)}">${i+1}</td>${listeH(`ekip:${e.id}`,i,'ad',r.ad||'','td',kenar(y,n,1,5).trim())}${listeH(`ekip:${e.id}`,i,'gorev',r.gorev||'','td',kenar(y,n,2,5).trim())}${listeH(`ekip:${e.id}`,i,'unvan',r.unvan||'','td',kenar(y,n,3,5).trim())}<td class="${kenar(y,n,4,5).trim()}"></td>`),{sinif:' adp-t adp-t--ekip'})}</div>`});
  }else if(o.t==='tel'){
   const l=c.liste('telefon');
   birim.push({html:`<div class="adp-tab">${tablo([112,78],['ARANACAK YER','TELEFON'],l.map((r,i)=>(y,n)=>`${listeH('telefon',i,'yer',r.yer||'','td',`brf-b${kenar(y,n,0,2)}`)}${listeH('telefon',i,'tel',r.tel||NOKTA,'td',`brf-o brf-b${kenar(y,n,1,2)}`)}`),{sinif:' adp-t adp-t--tel'})}</div>`});
  }else if(o.t==='kroki'){
   const l=gorseller.filter(g=>g.yer===o.k);
   if(!l.length)birim.push({html:`<div class="adp-kroki-bos"><span class="adp-ekran">Kroki yok. Kat Planı bölümünde çizilen planlar buraya kendiliğinden gelir; formdan resim de ekleyebilirsiniz.</span></div>`});
   for(const g of l)birim.push({html:`<figure class="adp-kroki${o.k==='toplanma'?' adp-kroki--tam':''}"><img src="${esc(g.resim)}" alt="${esc(g.ad||'Kroki')}"></figure>`});
  }else if(o.t==='resim')birim.push({kal:o.w<60,html:`<figure class="adp-resim"><img src="${esc(kaynak(o.src))}" alt="${esc(o.m)}" style="width:${o.w}mm;height:${o.h}mm"></figure>`});
  else if(o.t==='imza'){
   const f=a=>`<span class="brf-a" data-k="f:${a}">${esc(c.alan(a).v||NOKTA)}</span>`,kisi=(ad,un,rol)=>`<div><b>${f(ad)}</b>${f(un)}${rol?`<span>${rol}</span>`:''}</div>`;
   const uc=`${kisi('kulupAd','kulupUnvan','')}${kisi('vekilAd','vekilUnvan','İşveren Vekili')}`,isv=kisi('isverenAd','isverenUnvan','İşveren');
   birim.push({html:o.k==='hazirlayan'?`<div class="adp-imza adp-imza--uc"><strong>HAZIRLAYANLAR</strong>${uc}${isv}<em>${f('kapakTarih')}</em></div>`:`<div class="adp-imza">${uc}<em>${f('onayTarih')}</em>${isv}</div>`});
  }
 }
 return{birim,ic,sablon};
}

/* ── kâğıt ── */
const G=ad=>`<i class="brf-g brf-g--${ad}" aria-hidden="true"></i>`;
function ustHtml(c){
 const d=[['Doküman No',c.alan('belgeNo').v],['Tarih',c.alan('belgeTarih').v],['Revizyon Tarihi',c.alan('revTarih').v||'…../…../……'],['Revizyon No',c.alan('revNo').v]];
 return`<div class="brf-ust adp-ust">${G('meb')}<div><div class="brf-okul">${esc(buyuk(c.alan('okul').v)||NOKTA)} MÜDÜRLÜĞÜ</div><div class="brf-ust-ad">ACİL DURUM PLANI</div></div><div class="adp-dok">${d.map(([a,v])=>`<span>${a}</span><b>${esc(v||'……')}</b>`).join('')}</div></div>`;
}
const sayfaHtml=(ust,govde,no,{olcek=1,sinif=''}={})=>`<section class="brf-sayfa adp-sayfa${sinif?' '+sinif:''}" data-no="${esc(no)}" data-olcek="${olcek}" style="--brf-s:${olcek}">${ust}<div class="brf-govde">${govde}</div><div class="brf-altlik"><span>Sayfa ${esc(no)}</span></div></section>`;
/* Kapak: Brifing Dosyası kapağıyla aynı düzen; bilgiler formdan gelir, kapakta düzenlenmez. */
const kapakHtml=(c,foto)=>{const a=(k,v)=>({k,v,s:'oto'}),okul=`${buyuk(c.alan('okul').v)||NOKTA} MÜDÜRLÜĞÜ`;return K.kapakHtml({foto,tc:'T.C.',il:a('-il',`${buyuk(c.alan('il').v)||NOKTA} İL MİLLÎ EĞİTİM MÜDÜRLÜĞÜ`),okul:{...a('-okul',okul),pt:Math.min(22,Math.floor(22*46/Math.max(46,okul.length)*10)/10)},baslik:'ACİL DURUM\nPLANI',yil:c.alan('kapakYil').v||'',yazi:'YILI',alt:a('-alt',buyuk(c.alan('kapakTarih').v))})};
const icHtml=x=>x.d===1?`<div class="brf-ics brf-ics--bolum"><em>${esc(x.no)}</em><span>${esc(x.ad)}</span><i></i><b>${x.sayfa??''}</b></div>`:`<div class="brf-ics adp-ics${x.d}"><span>${x.no?esc(x.no)+'. ':''}${esc(x.ad)}</span><i></i><b>${x.sayfa??''}</b></div>`;

/* Birimleri sayfalara dizer. olc(html)→yükseklik; parcaOlc(html,seçici)→[yükseklik…]; H: gövde yüksekliği.
 * Başlık kendisini izleyen birimle aynı sayfada kalır; tablo satır satır bölünür, şema yalnız tek sayfaya sığmıyorsa bölünür. */
function yerlestir(birim,olc,parcaOlc,H){
 const sayfa=[];let s=null;const yeni=()=>{s={html:[],h:0};sayfa.push(s)},koy=(html,h)=>{s.html.push(html);s.h+=h};
 for(let i=0;i<birim.length;i++){
  const zincir=[];let j=i;while(birim[j]?.kal&&j<birim.length-1&&!(j>i&&birim[j].yeni)){zincir.push(birim[j]);j++}
  if(birim[j].yeni&&zincir.length)j--;else zincir.push(birim[j]);
  const son=zincir[zincir.length-1],bas=zincir.slice(0,-1),hBas=bas.reduce((a,b)=>a+olc(b.html),0),hSon=olc(son.html);
  if(!s||zincir[0].yeni&&s.html.length)yeni();
  i=j;const kalan=()=>H-s.h;
  if(hBas+hSon<=kalan()){zincir.forEach(b=>koy(b.html,olc(b.html)));continue}
  if(!son.parca||son.butun&&hSon+hBas<=H){if(s.html.length)yeni();zincir.forEach(b=>koy(b.html,olc(b.html)));continue}
  /* satır satır bölme */
  const p=parcaOlc(son.html,son.sec),taban=hSon-p.reduce((a,b)=>a+b,0);
  if(s.html.length&&hBas+taban+p[0]+(p[1]||0)>kalan())yeni();
  bas.forEach(b=>koy(b.html,olc(b.html)));
  let a=0,devam=false;
  while(a<son.parca.length){let n=0,h=taban;while(a+n<p.length&&h+p[a+n]<=kalan()){h+=p[a+n];n++}if(!n){if(s.html.length){yeni();continue}n=1;h+=p[a]}
   const html=son.sar(son.parca.slice(a,a+n),devam);koy(html,h);a+=n;devam=true;if(a<son.parca.length)yeni()}
 }
 return sayfa.map(x=>x.html.join(''));
}
global.AcilPlanCore={TUR,NOKTA,SAYFA,GRUPLAR,TEL_ALAN,TATBIKAT,EKIPLER,TELEFONLAR,YILLIK,esc,fold,egitimYili,yillar,belgeKimligi,gorselKimligi,kisiIzi,kisiler,otomatik,cozucu,doldur,bicim,sablonaCevir,belge,ustHtml,sayfaHtml,kapakHtml,icHtml,yerlestir};
})(window);
