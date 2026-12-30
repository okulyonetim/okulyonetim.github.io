/* Koruk Asistan — Mal Bildirim Formu
 * 3628 sayılı Kanun formu: ön yüz (Bölüm 1–4) ve arka yüz (Bölüm 5–8, açıklamalar, imza); tek A4 kâğıdın iki yüzüne iki sayfa basılır.
 * Kurumu, görevi, adı soyadı ve T.C. kimlik numarası öğretmen kaydından gelir. Öğretmen kendi formunu, idareci herkesinkini hazırlar.
 * Mal varlığı bilgisi özeldir: yazılanlar hiçbir yere kaydedilmez, uygulama açık kaldığı sürece bellekte durur. */
(function(global){
'use strict';
if(global.MalBildirimModule)return;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rows=t=>{const v=global.AppStore?.data?.(t);return Array.isArray(v)?v:[]};
const user=()=>global.AppStore?.get?.('session.user')||global.AKTIF_KULLANICI||{};
const yonetici=()=>user().admin===true||!!global.PermissionService?.isManager?.();
const buyuk=v=>String(v||'').toLocaleUpperCase('tr');

/* Sütun: [anahtar, form başlığı, ekrandaki ad, genişlik (mm), tür]   tür: para | sahip | [seçenekler] | '' */
const SAHIP=b=>['sahip',b,'Sahibi',41,'sahip'];
const BOLUM=[
 {id:'kisi',no:'1',ad:'KİMLİK BİLGİLERİ',ekran:'Kimlik bilgileri',ekle:'Eş veya çocuk ekle',yer:6,yuz:1,ipucu:'Kendiniz, eşiniz ve velayetiniz altındaki çocuklarınız.',s:[['ad','ADI VE SOYADI','Adı soyadı',81],['dogum','DOĞUM TARİHİ','Doğum tarihi',22,'','15.06.1985'],['yer','DOĞUM YERİ','Doğum yeri',16],['yakin','YAKINLIĞI (1)','Yakınlığı',21,['Kendi','Eşi','Çocuğu']],['tc','TÜRKİYE CUMHURİYETİ KİMLİK NO.','T.C. kimlik no',41]]},
 {id:'tasinmaz',no:'2',ad:'TAŞINMAZ MAL BİLGİLERİ',ekran:'Taşınmaz mallar',ekle:'Taşınmaz ekle',yer:10,yuz:1,ipucu:'Bina, arsa ve araziler; değeri ne olursa olsun yazılır.',s:[['deger','DEĞERİ','Değeri',30,'para'],['cins','TAŞINMAZIN CİNSİ (2)','Cinsi',23,['','Bina','Arsa','Arazi']],['adres','ADRESİ (mahal, ada, parsel nosu dahil)','Adresi (mahal, ada, parsel)',51],['hisse','HİSSE MİKTARI','Hisse miktarı',16,'','Tam veya 1/2'],['tarih','EDİNME TARİHİ','Edinme tarihi',20,'','15.06.2019'],SAHIP('MALİKİN TÜRKİYE CUMHURİYETİ KİMLİK NO.')]},
 {id:'koop',no:'3',ad:'KOOPERATİF BİLGİLERİ',ekran:'Kooperatif hisseleri',ekle:'Kooperatif ekle',yer:5,yuz:1,ipucu:'Arsa ve yapı kooperatifi hisseleri.',s:[['ad','KOOPERATİFİN ADI VE YERİ','Kooperatifin adı ve yeri',94],['deger','HİSSE DEĞERİ','Hisse değeri',26,'para'],['tarih','ÜYELİK TARİHİ','Üyelik tarihi',20,'','15.06.2019'],SAHIP('HİSSEDARIN TÜRKİYE CUMHURİYETİ KİMLİK NO.')]},
 {id:'tasit',no:'4',ad:'TAŞINIR MAL BİLGİLERİ',alt:'A - TAŞIT BİLGİLERİ',ekran:'Taşıtlar',ekle:'Taşıt ekle',yer:3,yuz:1,ipucu:'Kara, deniz ve hava ulaşım araçları.',s:[['plaka','PLAKA NO.','Plaka',28],['cins','TAŞITIN CİNSİ (3)','Cinsi',18,'','Otomobil'],['marka','TAŞITIN MARKASI','Markası',24],['deger','EDİNME DEĞERİ','Edinme değeri',34,'para'],['yil','MODEL YILI','Model yılı',16],['tarih','EDİNME TARİHİ','Edinme tarihi',20,'','15.06.2019'],SAHIP('SAHİBİNİN TÜRKİYE CUMHURİYETİ KİMLİK NO.')]},
 {id:'tasinir',alt:'B - DİĞER TAŞINIR MALLAR',ekran:'Diğer taşınır mallar',ekle:'Taşınır mal ekle',yer:10,yuz:1,ipucu:'Silah, koleksiyon, antika, kıymetli tablo, hayvan, ziraat ve iş makineleri.',s:[['cins','TAŞINIR MALIN CİNSİ (4)','Cinsi',64],['deger','EDİNME DEĞERİ','Edinme değeri',40,'para'],['yil','MODEL YILI','Model yılı',16],['tarih','EDİNME TARİHİ','Edinme tarihi',20,'','15.06.2019'],SAHIP('SAHİBİNİN TÜRKİYE CUMHURİYETİ KİMLİK NO.')]},
 {id:'banka',no:'5',ad:'BANKA VE MENKUL DEĞERLERE AİT BİLGİLER',ekran:'Banka ve menkul değerler',ekle:'Hesap veya menkul değer ekle',yer:10,yuz:2,ipucu:'Yurt içi ve yurt dışındaki bankalarda bulunan para ve menkul değerler.',s:[['nitelik','PARA VEYA MENKUL DEĞERİN NİTELİĞİ (5)','Niteliği',66,'','Vadeli hesap'],['miktar','MİKTARI','Miktarı',50,'sayi'],['cins','CİNSİ','Cinsi',24,'','TL'],SAHIP('SAHİBİNİN TÜRKİYE CUMHURİYETİ KİMLİK NO.')]},
 {id:'altin',no:'6',ad:'ALTIN VE MÜCEVHERAT BİLGİLERİ',ekran:'Altın ve mücevherat',ekle:'Altın veya mücevher ekle',yer:4,yuz:2,ipucu:'',s:[['cins','CİNSİ','Cinsi',79,'','Çeyrek altın'],['deger','DEĞERİ','Değeri',37,'para'],['miktar','MİKTARI','Miktarı',24,'sayi'],SAHIP('SAHİBİNİN TÜRKİYE CUMHURİYETİ KİMLİK NO.')]},
 {id:'borc',no:'7',ad:'BORÇ - ALACAK BİLGİLERİ',ekran:'Borç ve alacaklar',ekle:'Borç veya alacak ekle',yer:6,yuz:2,ipucu:'Kendi borcunuzda borçluya kendi adınızı, alacaklıya kişiyi ya da bankayı yazın.',s:[['borclu','BORÇLUNUN ADI VE SOYADI (6)','Borçlu',66],['alacakli','ALACAKLININ ADI VE SOYADI (6)','Alacaklı',66],['tutar','BORÇ / ALACAK TUTARI','Tutarı',49,'para']]},
 {id:'hak',no:'8',ad:'HAKLAR VE BEYANI GEREKLİ GÖRÜLEN DİĞER SERVET UNSURLARI',ekran:'Haklar ve diğer servet unsurları',ekle:'Hak veya gelir ekle',yer:14,yuz:2,ipucu:'İhtira beratı, marka, telif hakkı ve beyanı gereken diğer gelirler.',s:[['hak','HAK (7) VEYA BEYANI GEREKLİ GÖRÜLEN DİĞER SERVET UNSURLARI','Hak veya servet unsuru',96],['edinme','EDİNME ŞEKLİ','Edinme şekli',44],SAHIP('SAHİBİNİN TÜRKİYE CUMHURİYETİ KİMLİK NO.')]}
];
const KANUN='3628 sayılı Kanunun 2 nci ve Mal Bildiriminde Bulunulması Hakkında Yönetmeliğin 8 nci maddesine göre mal bildiriminde bulunacak olanlar kendileri ile eşleri ve velayetleri altındaki çocuklarının taşınır ve taşınmaz malları ile arsa ve yapı kooperatifi gibi kooperatiflerde bulunan hisselerini değerleri ne olursa olsun formun 2 nci ve 3 ncü bölümlerine kaydetmek zorundadırlar. Formun 4 - 8 nci bölümlerine kaydedilmesi gereken her türlü kara, deniz ve hava taşıt araçları, traktör, biçer döver, harman makinası ve diğer ziraat makinaları, inşaat ve iş makinaları, hayvanlar, kolleksiyon ve antika ev eşyaları ile haklar, alacaklar, borçlar ve gelirlerden, kendilerine ödeme yapılanlara aylık net ödemenin, ödeme yapılmayanlara ise GİH sınıfındaki 1. derece Şube Müdürüne yapılan aylık net ödemenin, beş katından fazla tutardaki kısmı beyan edilir.';
const ACIKLAMA=['Yakınlığı sütununa "kendi", "eşi" veya "çocuğu" ibaresi yazılacaktır.','Bu bölüme "bina", "arsa" veya "arazi" yazılacaktır.','Bu bölüme kara, deniz veya hava ulaşım araçları yazılacaktır.','Silah, pul, diğer kolleksiyonlar, antikalar, kıymetli tablolar, hayvanlar vs.','Yurt içindeki veya yurt dışındaki bankalar ile özel finans kuruluşlarında bulunan para veya menkul değerler yazılacaktır.','Tüzel kişilerde unvan yazılacaktır.','Menkul mallara ait ihtira beratı, alameti farika ve telif hakkı gibi haklar yazılacaktır.'];

/* ── kayıtlardan gelen bilgiler ── */
const adi=o=>`${o?.ad||''} ${o?.soyad||''}`.trim()||o?.adSoyad||'';
const gorevi=o=>{const u=String(o?.unvan||'').trim(),b=String(o?.brans||'').trim();return u&&!/^öğretmen$/i.test(u)?u:b?(/öğretmen/i.test(b)?b:/öğretmenliği$/i.test(b)?b:`${b} Öğretmeni`):u||'Öğretmen'};
const trTarih=(d=new Date())=>`${String(d.getDate()).padStart(2,'0')}.${String(d.getMonth()+1).padStart(2,'0')}.${d.getFullYear()}`;
const tarihYaz=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(v||''));return m?`${m[3]}.${m[2]}.${m[1]}`:String(v||'')};
function yeniForm(o,okulAdi){
 const f={kurum:okulAdi||'',gorev:gorevi(o),sicil:String(o?.sicilNo||'').trim(),tarih:trTarih()};BOLUM.forEach(b=>{f[b.id]=[]});
 f.kisi=[{ad:adi(o),dogum:tarihYaz(o?.dogumTarihi),yer:String(o?.dogumYeri||'').trim(),yakin:'Kendi',tc:String(o?.tcKimlikNo||o?.tcNo||o?.tc||'').trim()}];return f
}

/* ── çıktı ── */
const bicim=(v,tur)=>{const t=String(v??'').trim();return/^\d{4,}$/.test(t)&&(tur==='para'||tur==='sayi')?Number(t).toLocaleString('tr-TR')+(tur==='para'?' TL':''):tur==='para'&&/^\d+$/.test(t)?`${t} TL`:t};
const deger=(f,s,r)=>s[4]==='sahip'?String(f.kisi[Number(r.sahip)||0]?.tc||''):bicim(r[s[0]],s[4]);
const dolu=(b,r)=>b.s.some(s=>s[4]!=='sahip'&&!(b.id==='kisi'&&s[0]==='yakin')&&String(r[s[0]]||'').trim());
/* Uzun yazı küçük puntoyla iki-üç satıra iner; satır uzadıkça boş satırlar kısalır, sayfa taşmaz. */
const satirSay=(t,mm)=>t.length*1.5<=mm-1.5?1:Math.max(2,Math.ceil(t.length*1.18/(mm-2)));
function tablolar(f,yuz,butce){
 const bl=BOLUM.filter(b=>b.yuz===yuz),hazir=bl.map(b=>f[b.id].filter(r=>dolu(b,r)).slice(0,b.yer).map(r=>{const h=b.s.map(s=>{const t=deger(f,s,r);return{t,n:satirSay(t,s[3])}});const n=Math.max(...h.map(x=>x.n));return{h,mm:n>1?n*2.5+.7:0}}));
 const uzun=hazir.flat().reduce((t,r)=>t+r.mm,0),kalan=bl.reduce((t,b)=>t+b.yer,0)-hazir.flat().filter(r=>r.mm).length,mm=Math.max(3.3,Math.min(5.4,(butce-uzun)/Math.max(1,kalan)));
 return bl.map((b,i)=>{
  const govde=Array.from({length:b.yer},(_,k)=>{const r=hazir[i][k];return`<tr style="height:${(r?.mm||mm).toFixed(2)}mm"><td>${r?k+1:''}</td>${b.s.map((s,j)=>`<td${r&&r.h[j].n>1?' class="uzun"':''}>${r?esc(r.h[j].t):''}</td>`).join('')}</tr>`}).join('');
  return`${b.no?`<div class="mbf-bolum"><b>BÖLÜM - ${b.no}</b><b>${b.ad}</b></div>`:''}${b.alt?`<div class="mbf-alt">${b.alt}</div>`:''}<table class="mbf"><colgroup><col style="width:4.74%">${b.s.map(s=>`<col style="width:${(s[3]/1.9).toFixed(2)}%">`).join('')}</colgroup><thead><tr><th>SIRA NO.</th>${b.s.map(s=>`<th>${esc(s[1])}</th>`).join('')}</tr></thead><tbody>${govde}</tbody></table>`}).join('')
}
function belge(f){
 const k=f.kisi[0]||{},p=String(k.ad||'').trim().split(/\s+/),soyad=p.length>1?p.pop():'';
 return`<section class="mbf-sayfa"><div class="mbf-ust"><h1>MAL BİLDİRİMİ</h1><dl><dt>KURUMU</dt><dd>${esc(f.kurum)}</dd><dt>GÖREVİ</dt><dd>${esc(f.gorev)}</dd><dt>SİCİL NO.</dt><dd>${esc(f.sicil)}</dd></dl></div><p class="mbf-kanun">${KANUN}</p>${tablolar(f,1,164)}</section>
<section class="mbf-sayfa">${tablolar(f,2,172)}<div class="mbf-son"><div><b>AÇIKLAMALAR</b><ol>${ACIKLAMA.map(x=>`<li>${x}</li>`).join('')}</ol></div><div><b>BİLDİRİM SAHİBİNİN</b><dl><dt>ADI</dt><dd>${esc(p.join(' '))}</dd><dt>SOYADI</dt><dd>${esc(buyuk(soyad))}</dd><dt>TARİH</dt><dd>${esc(f.tarih)}</dd></dl><span>İMZA</span></div></div></section>`
}
async function yazdir(formlar,ad){
 if(!formlar.length)return;if(!global.ReportEngine?.printReport)await global.AppLoader?.loadScript?.('js/modules/report-engine.js');
 if(!global.ReportEngine?.printReport){global.toast?.('Rapor motoru hazır değil.');return}
 return global.ReportEngine.printReport('Mal Bildirim Formu',`<div class="mbf-belge">${formlar.map(belge).join('')}</div>`,{fileName:ad,yon:'dikey',akis:true,kenarBosluk:10,logoGoster:false,baslikGoster:false,tarihGoster:false,okulAdi:' ',ozellestirilebilir:false,sablon:false})
}

/* ── ekran ── */
let kok=null,secili='',formlar=new Map(),unsubs=[],acikBolum=new Set();
const ogretmenler=()=>rows('ogretmenler').filter(o=>o.aktif!==false).sort((a,b)=>adi(a).localeCompare(adi(b),'tr'));
const benId=()=>String(user().bagliOgretmenId||user().ogretmenId||'');
const ogretmen=id=>rows('ogretmenler').find(o=>String(o.id)===String(id));
const okul=o=>(o&&global.SchoolIdentity?.okulAdi?.({ogretmenId:o.id}))||global.SchoolIdentity?.okulAdi?.()||global.ReportEngine?.schoolInfo?.().okulAdi||'';
function form(id){const o=ogretmen(id);let f=formlar.get(id);if(!f||(!f.elle&&o)){f=yeniForm(o||{},okul(o));formlar.set(id,f)}return f}
function alan(b,s,r,i,f){
 const ad=`data-mbf="${b.id}.${i}.${s[0]}"`,v=r[s[0]]??'';let g;
 if(s[4]==='sahip')g=`<select ${ad}>${f.kisi.map((k,n)=>`<option value="${n}"${Number(v)===n?' selected':''}>${esc(k.ad||`${n+1}. kişi`)}${k.yakin?` (${esc(k.yakin.toLocaleLowerCase('tr'))})`:''}</option>`).join('')}</select>`;
 else if(Array.isArray(s[4]))g=`<select ${ad}>${s[4].map(x=>`<option${x===v?' selected':''} value="${esc(x)}">${esc(x||'Seçin')}</option>`).join('')}</select>`;
 else g=`<input ${ad} value="${esc(v)}" autocomplete="off" placeholder="${esc(s[5]||'')}"${s[0]==='tc'?' inputmode="numeric" maxlength="11"':s[4]==='para'?' inputmode="decimal"':''}>`;
 return`<label class="ka-field"><span class="ka-field__label">${esc(s[2])}</span>${g}</label>`
}
function bolumHtml(b,f){
 const l=f[b.id];return`<details class="ka-card ka-mbf-bolum" data-mbf-bolum="${b.id}"${b.id==='kisi'||acikBolum.has(b.id)?' open':''}><summary><strong>${esc(b.ekran)}</strong><span>${l.length?`${l.length} kayıt`:'Yok'}</span></summary><div class="ka-mbf-ic">${b.ipucu?`<p>${esc(b.ipucu)}</p>`:''}${l.map((r,i)=>`<div class="ka-mbf-satir"><div class="ka-mbf-alanlar">${b.s.map(s=>alan(b,s,r,i,f)).join('')}</div>${b.id==='kisi'&&!i?'':`<button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-mbf-sil="${b.id}.${i}">Satırı sil</button>`}</div>`).join('')}${l.length<b.yer?`<button type="button" class="ka-btn ka-btn--secondary" data-mbf-ekle="${b.id}">${esc(b.ekle)}</button>`:`<p>Formda bu bölüm için ${b.yer} satır var, hepsi doldu.</p>`}</div></details>`
}
function ciz(){
 if(!kok)return;const y=yonetici(),l=ogretmenler();if(!y)secili=benId();else if(!secili||!ogretmen(secili))secili=ogretmen(benId())?benId():String(l[0]?.id||'');
 const o=ogretmen(secili),f=form(secili);
 kok.innerHTML=`<section class="ka-stack ka-mbf" data-mal-bildirim><header class="ka-page-head"><div><h2>Mal Bildirim Formu</h2><p>Bilgiler öğretmen kaydından gelir. Form tek A4 kâğıdın ön ve arka yüzüne basılır.</p></div></header>
<article class="ka-card"><div class="ka-card__body ka-stack">${y?`<div class="ka-mbf-kim"><label class="ka-field"><span class="ka-field__label">Öğretmen</span><select data-mbf-kim>${l.map(x=>`<option value="${esc(x.id)}"${String(x.id)===secili?' selected':''}>${esc(adi(x))}${x.brans?` (${esc(x.brans)})`:''}</option>`).join('')}</select></label><button type="button" class="ka-btn ka-btn--secondary" data-mbf-toplu>Birden çok öğretmene yazdır</button></div>`:''}
<div class="ka-mbf-alanlar">${[['kurum','Kurumu'],['gorev','Görevi'],['sicil','Sicil no'],['tarih','Bildirim tarihi']].map(([k,a])=>`<label class="ka-field"><span class="ka-field__label">${a}</span><input data-mbf-ust="${k}" value="${esc(f[k])}" autocomplete="off"></label>`).join('')}</div>${o&&!f.kisi[0]?.tc?`<p class="ka-mbf-not">${y?'Bu öğretmenin kaydında T.C. kimlik numarası yok. Öğretmenler sayfasından eklerseniz buraya kendiliğinden gelir.':'Kaydınızda T.C. kimlik numarası yok; aşağıya yazabilirsiniz.'}</p>`:!o?'<p class="ka-mbf-not">Hesabınız bir öğretmen kaydına bağlı değil; bilgileri elle yazın.</p>':''}</div></article>
${BOLUM.map(b=>bolumHtml(b,f)).join('')}
<article class="ka-card"><div class="ka-card__body ka-mbf-alt"><p>Mal varlığı bilgileriniz hiçbir yere kaydedilmez; uygulamayı kapatınca silinir. Yazdırırken “önlü arkalı” seçin.</p><div><button type="button" class="ka-btn ka-btn--secondary" data-mbf-temizle>Formu sıfırla</button><button type="button" class="ka-btn" data-mbf-yazdir>Yazdır veya PDF al</button></div></div></article></section>`
}
const dosyaAdi=f=>`Mal Bildirim Formu ${f.kisi[0]?.ad||''}`.trim();
async function toplu(){
 if(!global.OkulGorevleri)await global.AppLoader?.loadScript?.('js/modules/okul-gorevleri.js');if(!global.MuhatapSecici)await global.AppLoader?.loadScript?.('js/modules/muhatap-secici.js');
 if(!global.MuhatapSecici)return global.toast?.('Öğretmen seçimi açılamadı.');
 global.MuhatapSecici.sahiplen?.('mal-bildirim');
 global.MuhatapSecici.ac({baslik:'Kimlerin formu yazdırılsın?',kicker:'Mal bildirim formu',hedef:{gruplar:['herkes']},onay:h=>{const l=global.MuhatapSecici.kisiler(h).map(k=>ogretmen(k.id)).filter(Boolean);if(!l.length){global.toast?.('Öğretmen seçilmedi.');return}yazdir(l.map(o=>form(String(o.id))),`Mal Bildirim Formu ${l.length} öğretmen`)}})
}
function tikla(e){
 const b=e.target.closest('button');if(!b||!kok)return;const d=b.dataset,f=form(secili);
 if(d.mbfEkle){f.elle=true;const t=BOLUM.find(x=>x.id===d.mbfEkle);f[t.id].push(t.id==='kisi'?{yakin:f.kisi.some(k=>k.yakin==='Eşi')?'Çocuğu':'Eşi'}:{sahip:0});acikBolum.add(t.id);ciz();const s=kok.querySelectorAll(`[data-mbf-bolum="${t.id}"] .ka-mbf-satir`);s[s.length-1]?.querySelector('input,select')?.focus()}
 else if(d.mbfSil){const[k,i]=d.mbfSil.split('.');f.elle=true;f[k].splice(Number(i),1);if(k==='kisi')BOLUM.forEach(x=>x.id!=='kisi'&&f[x.id].forEach(r=>{const n=Number(r.sahip)||0;if(n===Number(i))r.sahip=0;else if(n>Number(i))r.sahip=n-1}));acikBolum.add(k);ciz()}
 else if('mbfYazdir' in d)yazdir([f],dosyaAdi(f));
 else if('mbfToplu' in d)toplu();
 else if('mbfTemizle' in d){if(f.elle&&!global.confirm('Bu formda yazdıklarınız silinsin mi?'))return;formlar.delete(secili);ciz()}
}
function yazildi(e){
 const t=e.target,d=t.dataset;if(d.mbfKim!==undefined){if(e.type==='change'){secili=t.value;ciz()}return}
 const f=form(secili);if(d.mbfUst){f.elle=true;f[d.mbfUst]=t.value}
 else if(d.mbf){const[k,i,a]=d.mbf.split('.');f.elle=true;const r=f[k][i];if(r)r[a]=a==='sahip'?Number(t.value):t.value;
  if(e.type==='change'&&k==='kisi'&&(a==='ad'||a==='yakin'))kok.querySelectorAll('select[data-mbf$=".sahip"]').forEach(s=>{const o=s.options[Number(i)];if(o)o.textContent=`${r.ad||`${Number(i)+1}. kişi`} (${String(r.yakin||'').toLocaleLowerCase('tr')})`})}
}
async function hazirla(){const SE=global.SyncEngine;if(!SE||!global.COL)return;try{const l=['ogretmenler','okulBilgileri','siniflar','dersProgrami'].filter(k=>global.COL[k]);l.forEach(k=>SE.register(k,global.COL[k]));await SE.localHydrate(l)}catch(e){console.warn('[Mal bildirim]',e?.message||e)}}
async function open(target=document.getElementById('v2ModuleRoot')){
 if(!target)return false;unmount();kok=document.createElement('div');target.replaceChildren(kok);
 kok.addEventListener('click',tikla);kok.addEventListener('input',yazildi);kok.addEventListener('change',yazildi);kok.addEventListener('toggle',e=>{const k=e.target.dataset?.mbfBolum;if(k)acikBolum[e.target.open?'add':'delete'](k)},true);
 ciz();const benim=kok;['data.ogretmenler','data.okulBilgileri'].forEach(p=>{const u=global.AppStore?.subscribe?.(p,()=>{if(kok===benim&&!kok.contains(document.activeElement))ciz()});if(u)unsubs.push(u)});
 await hazirla();if(kok===benim&&!kok.contains(document.activeElement))ciz();return true
}
function unmount(){global.MuhatapSecici?.kapat?.('mal-bildirim');unsubs.forEach(u=>{try{u()}catch(_){}});unsubs=[];kok=null}
global.MalBildirimModule={open,unmount,render:ciz};
global.MalBildirimCekirdek={BOLUM,yeniForm,belge,bicim};
})(window);
