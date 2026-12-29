/* Koruk Asistan — İSG Dosyası (okul iş sağlığı ve güvenliği): belgeler, risk değerlendirmesi, iş planı, periyodik bakım ve mevzuat.
 * Belge metinleri data/isg/isg.json dosyasındadır. Yalnız yönetim kullanır; her kayıt ayrı belgedir
 * (oy_idariBilgiler/isg-<yıl>-<anahtar>; risk ve bakım yıldan yıla taşındığı için isg-genel-<anahtar>; tur:'isg'). */
(function(global){
'use strict';
if(global.IsgModule)return;
const B=global.SinifBaglam;
if(!B)return;
const TIP='idariBilgiler',VERI_YOLU='data/isg/isg.json?v=3';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const buyuk=v=>String(v||'').toLocaleUpperCase('tr');
const SEKMELER=[['belge','Belgeler'],['risk','Risk'],['plan','İş Planı'],['bakim','Bakım'],['bilgi','ℹ️ Bilgi']];
const AYLAR=['Eylül','Ekim','Kasım','Aralık','Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Yıl boyu'];
const NOKTA='……………………';
let S=null,VERI=null,unsubs=[];
const kokBul=()=>document.querySelector('#v2ModuleRoot [data-isg-page]');
const yil=()=>B.egitimYili();
const onEk=genel=>`isg-${genel?'genel':yil()}-`;
/* depodaki kayıtlar + henüz yansımamış yazmalar */
function kayitlar(genel){
 const on=onEk(genel),m={};
 for(const x of B.rows(TIP))if(String(x.id||'').startsWith(on))m[String(x.id).slice(on.length)]=x;
 for(const [id,v] of Object.entries(S?.yerel||{}))if(id.startsWith(on))m[id.slice(on.length)]={...m[id.slice(on.length)],...v};
 return m;
}
async function yaz(anahtar,alanlar,genel=false){
 const D=global.DeviceData,kol=global.COL?.[TIP];if(!D?.set||!kol){global.toast?.('Kayıt hazır değil; biraz sonra yeniden deneyin.');return}
 const id=onEk(genel)+anahtar;S.yerel[id]={...S.yerel[id],...alanlar};
 try{await D.set(TIP,kol,id,{tur:'isg',...alanlar,guncelleyen:String(B.user().adSoyad||B.user().ad||''),kayitZamani:new Date().toISOString()},{merge:true})}
 catch(e){console.error('[ISG/kayıt]',e);global.toast?.('Kaydedilemedi: '+(e?.message||e))}
}
const yeniId=()=>'x'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);

/* ── kişiler ve yer tutucular ── */
const adi=t=>B.adBicimi(B.adSoyad(t));
const calisanlar=(tur='tum')=>{
 const l=[],var_=new Set(),koy=(t,g)=>{const ad=adi(t);if(ad&&!var_.has(ad)&&t.aktif!==false){var_.add(ad);l.push({ad,gorev:g})}};
 if(tur==='tum')B.rows('ogretmenler').forEach(t=>koy(t,t.unvan||'Öğretmen'));
 B.rows('personel').forEach(t=>koy(t,t.gorev||t.unvan||'Personel'));
 return l;
};
const vekilAdi=()=>adi(B.rows('ogretmenler').find(t=>/yardımcı/i.test(`${t.unvan||''} ${t.gorev||''}`))||null);
/* Çıktı başlığı: üst makam, il/ilçe ve okul adı seçilir; tüm İSG çıktılarında geçerlidir (isg-genel-antet). */
const USTLER=[['kaymakamlik','Kaymakamlık'],['valilik','Valilik'],['yok','Üst makam yazılmasın']];
function okulAdlari(){
 const l=[['ortak','Ortak ad',global.SchoolIdentity?.get?.()?.genelAd||B.okulAdi(0)],['ortaokul','Ortaokul',B.okulAdi(5)],['ilkokul','İlkokul',B.okulAdi(1)]];
 return l.filter((x,i)=>x[2]&&(!i||x[2]!==l[0][2]));
}
function antetAyari(){
 const k=kayitlar(true).antet||{},o=B.okulKaydi(),ilce=String(o.ilce||o.ilceAdi||'').trim(),il=String(o.il||o.ilAdi||'').trim();
 const ust=k.ust||(ilce?'kaymakamlik':il?'valilik':'yok'),yer=k.yer??(ust==='valilik'?il:ilce),adlar=okulAdlari(),okulSec=k.okulSec||adlar[0]?.[0]||'elle';
 const okul=okulSec==='elle'?String(k.okulElle||''):adlar.find(x=>x[0]===okulSec)?.[2]||adlar[0]?.[2]||'';
 return{ust,yer,il,ilce,okulSec,okulElle:k.okulElle||'',okul};
}
function sabitler(){
 const a=antetAyari();
 return{mudur:B.okulMuduru(),vekil:vekilAdi(),okul:a.okul,yil:yil(),mem:a.ust==='valilik'?'İL MİLLÎ EĞİTİM MÜDÜRLÜĞÜNE':'İLÇE MİLLÎ EĞİTİM MÜDÜRLÜĞÜNE'};
}
const antetSatirlari=()=>{
 const a=antetAyari(),l=['T.C.'];
 if(a.ust!=='yok')l.push(`${a.yer?buyuk(a.yer):NOKTA} ${a.ust==='valilik'?'VALİLİĞİ':'KAYMAKAMLIĞI'}`);
 const okul=buyuk(a.okul||NOKTA).replace(/\s*MÜDÜRLÜĞÜ\s*$/,'');l.push(`${okul} MÜDÜRLÜĞÜ`);return l;
};
const coz=(metin,d)=>String(metin??'').replace(/\{(\w+)\}/g,(_,k)=>d[k]||NOKTA);
/* belge formunun değerleri: kayıtlı → varsayılan ({vekil} gibi yer tutucular çözülür) */
function degerler(b){
 const kayit=kayitlar()[`b-${b.id}`]?.alanlar||{},s=sabitler(),d={};
 for(const [k,,tur,vars] of b.alanlar){const v=kayit[k]??(vars?String(vars).replace(/\{(\w+)\}/g,(_,x)=>s[x]||''):'');d[k]=tur==='date'&&v?String(v).split('-').reverse().join('.'):v}
 return{...s,...d,ham:kayit};
}
const belgeler=()=>VERI.belgeler;
const gruplar=()=>[...new Set(belgeler().map(b=>b.grup))];
const satirlar=(tohum,on)=>{
 const k=kayitlar(on!=='g'),l=tohum.map(x=>({...x,...k[`${on}-${x.id}`],id:x.id}));
 const var_=new Set(tohum.map(x=>x.id));
 for(const [a,v] of Object.entries(k))if(a.startsWith(on+'-')&&!var_.has(a.slice(on.length+1)))l.push({...v,id:a.slice(on.length+1),ozel:true});
 return l.filter(x=>!x.silindi);
};
const riskler=()=>satirlar(VERI.risk,'r');
const bakimlar=()=>satirlar(VERI.bakim,'m');
const gorevler=()=>satirlar(VERI.gorevler,'g').sort((a,b)=>AYLAR.indexOf(a.ay)-AYLAR.indexOf(b.ay));
const duzey=r=>r>=25?'Tolere edilemez':r>=15?'Yüksek':r>=8?'Orta':r>=3?'Düşük':'Önemsiz';
function sonraki(son,ay){if(!son||!Number(ay))return'';const [y,m,g]=son.split('-').map(Number),son_=new Date(Date.UTC(y,m-1+Number(ay)+1,0)).getUTCDate();return new Date(Date.UTC(y,m-1+Number(ay),Math.min(g,son_))).toISOString().slice(0,10)}
const bugun=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const trTarih=v=>v?String(v).split('-').reverse().join('.'):'';

/* ── ekran ── */
const alan=(ad,icerik)=>`<label class="ka-field"><span class="ka-field__label">${esc(ad)}</span>${icerik}</label>`;
const giris=(oz,v,ek='')=>`<input class="ka-input" ${oz} value="${esc(v??'')}" ${ek}>`;
const uzun=(oz,v)=>`<textarea class="ka-textarea" rows="3" ${oz}>${esc(v??'')}</textarea>`;
const secim=(oz,l,v)=>`<select class="ka-select" ${oz}>${l.map(x=>`<option${String(x)===String(v)?' selected':''}>${esc(x)}</option>`).join('')}</select>`;
const dugme=(oz,ad,tur='secondary')=>`<button type="button" class="ka-btn ka-btn--${tur}" ${oz}>${ad}</button>`;
const kart=(ic)=>`<article class="ka-card"><div class="ka-card__body ka-stack">${ic}</div></article>`;
const acilir=(anahtar,baslik,alt,ic,oz='')=>`<details class="ka-card se-kayit" data-isg-ac="${esc(anahtar)}" ${oz}${S.acik.has(anahtar)?' open':''}><summary><b>${esc(baslik)}</b><small>${esc(alt)}</small></summary><div class="ka-stack">${ic}</div></details>`;
function antetKarti(){
 const a=antetAyari(),sec=(ad,l,v)=>`<select class="ka-select" data-isg-antet="${ad}">${l.map(([d,y])=>`<option value="${d}"${d===v?' selected':''}>${esc(y)}</option>`).join('')}</select>`;
 const adlar=okulAdlari().map(([d,t,ad])=>[d,`${t}: ${ad}`]).concat([['elle','Elle yazacağım']]);
 return acilir('antet','Çıktı başlığı',antetSatirlari().slice(1).join(' · '),`${alan('Üst makam',sec('ust',USTLER,a.ust))}${a.ust==='yok'?'':alan(a.ust==='valilik'?'İl adı':'İlçe adı',giris('data-isg-antet="yer"',a.yer))}${alan('Okul adı',sec('okulSec',adlar,a.okulSec))}${a.okulSec==='elle'?alan('Başlıkta yazacak okul adı',giris('data-isg-antet="okulElle"',a.okulElle)):''}`);
}
function belgeSekmesi(){
 const k=kayitlar();
 return kart(`${dugme('data-isg-yazdir="kontrol"','İSG dosyası kontrol listesi')}${dugme('data-isg-yazdir="pano"','İSG panosu (tüm talimat ve afişler)')}`)
 +gruplar().map(g=>`<div class="isg-baslik"><h3>${esc(g)}</h3>${bilgiDugme(KONU_GRUP[g]||'genel',g)}</div>${belgeler().filter(b=>b.grup===g).map(b=>{
  const kayit=k[`b-${b.id}`]||{},d=degerler(b);
  const formlar=b.alanlar.map(([a,ad,tur])=>{const v=kayit.alanlar?.[a]??(tur==='date'?'':d[a]),oz=`data-isg-alan="${a}"`;return alan(ad,tur==='date'?giris(oz,v,'type="date"'):tur==='uzun'?uzun(oz,v):giris(oz,v,tur==='kisi'?'list="isg-kisiler"':''))}).join('');
  return acilir(`b-${b.id}`,b.ad,kayit.hazir?'Dosyada var':b.aciklama||'Henüz dosyada yok',`${formlar}<label class="ka-check"><input type="checkbox" data-isg-hazir ${kayit.hazir?'checked':''}> İmzalandı, dosyada</label>${dugme(`data-isg-yazdir="b-${b.id}"`,'Yazdır / PDF','primary')}`,`data-isg-belge="${b.id}"`);
 }).join('')}`).join('')
 +`<datalist id="isg-kisiler">${calisanlar().map(x=>`<option value="${esc(x.ad)}">`).join('')}</datalist>`;
}
function riskSekmesi(){
 const l=riskler(),bolumler=[...new Set(l.map(x=>x.bolum))],puan=[1,2,3,4,5];
 return kart(`<div class="isg-baslik">${dugme('data-isg-yazdir="risk"','Risk değerlendirme formu (PDF)','primary')}${bilgiDugme('risk','Risk değerlendirmesi')}</div>`)
 +bolumler.map(b=>`<h3>${esc(b)}</h3>${l.filter(x=>x.bolum===b).map(x=>acilir(`r-${x.id}`,x.tehlike||'Yeni tehlike',`Puan ${x.o*x.s} · ${duzey(x.o*x.s)}${x.tamam?' · önlem alındı':''}`,
  `${alan('Bölüm',giris('data-isg-r="bolum"',x.bolum))}${alan('Tehlike',giris('data-isg-r="tehlike"',x.tehlike))}${alan('Olası sonuç',giris('data-isg-r="risk"',x.risk))}${alan('Olasılık (1-5)',secim('data-isg-r="o"',puan,x.o))}${alan('Şiddet (1-5)',secim('data-isg-r="s"',puan,x.s))}${alan('Alınacak önlem',uzun('data-isg-r="onlem"',x.onlem))}${alan('Sorumlu',giris('data-isg-r="sorumlu"',x.sorumlu,'list="isg-kisiler"'))}${alan('Termin',giris('data-isg-r="termin"',x.termin,'type="date"'))}<label class="ka-check"><input type="checkbox" data-isg-r="tamam" ${x.tamam?'checked':''}> Önlem alındı</label>${dugme('data-isg-sil="r"','Listeden çıkar','ghost')}`,`data-isg-satir="${esc(x.id)}"`)).join('')}`).join('')
 +dugme('data-isg-ekle="r"','＋ Tehlike ekle')+`<datalist id="isg-kisiler">${calisanlar().map(x=>`<option value="${esc(x.ad)}">`).join('')}</datalist>`;
}
function planSekmesi(){
 return kart(`<div class="isg-baslik">${dugme('data-isg-yazdir="plan"','Yıllık çalışma planı (PDF)','primary')}${bilgiDugme('genel','Yıllık plan')}</div>`)
 +gorevler().map(x=>acilir(`g-${x.id}`,x.is_||'Yeni iş',[x.ay,x.sorumlu,x.tamam?'Yapıldı':'Bekliyor'].filter(Boolean).join(' · '),
  `${alan('İş',uzun('data-isg-g="is_"',x.is_))}${alan('Ay',secim('data-isg-g="ay"',AYLAR,x.ay))}${alan('Sorumlu',giris('data-isg-g="sorumlu"',x.sorumlu))}${alan('Dayanak',giris('data-isg-g="dayanak"',x.dayanak))}<label class="ka-check"><input type="checkbox" data-isg-g="tamam" ${x.tamam?'checked':''}> Yapıldı</label>${dugme('data-isg-sil="g"','Plandan çıkar','ghost')}`,`data-isg-satir="${esc(x.id)}"`)).join('')+dugme('data-isg-ekle="g"','＋ İş ekle');
}
function bakimSekmesi(){
 return kart(`<div class="isg-baslik">${dugme('data-isg-yazdir="bakim"','Bakım takip çizelgesi (PDF)','primary')}${bilgiDugme('bakim','Periyodik bakım')}</div>`)
 +bakimlar().map(x=>{const s=sonraki(x.son,x.ay);return acilir(`m-${x.id}`,x.ad||'Yeni ekipman',x.yok?'Okulda yok':s?`Sonraki: ${trTarih(s)}${s<bugun()?' · GECİKTİ':''}`:'Tarih girilmedi',
  `${s&&s<bugun()&&!x.yok?'<p class="se-uyari">Kontrol süresi geçmiş.</p>':''}${alan('Ekipman',giris('data-isg-m="ad"',x.ad))}${alan('Son kontrol',giris('data-isg-m="son"',x.son,'type="date"'))}${alan('Kaç ayda bir',giris('data-isg-m="ay"',x.ay,'type="number" min="1" max="120"'))}${alan('Yapan firma / not',giris('data-isg-m="not"',x.not))}<label class="ka-check"><input type="checkbox" data-isg-m="yok" ${x.yok?'checked':''}> Bu ekipman okulda yok</label>${dugme('data-isg-sil="m"','Listeden çıkar','ghost')}`,`data-isg-satir="${esc(x.id)}"`)}).join('')+dugme('data-isg-ekle="m"','＋ Ekipman ekle');
}
/* Bilgi: bütün mevzuat ve açıklamalar tek sayfada, konu konu renkli kutularda; diğer sekmelerdeki ℹ️ düğmeleri ilgili konuya götürür. */
const KONU_GRUP={'Görevlendirme ve kurullar':'isveren','Çalışan temsilcisi':'temsilci','Kişisel koruyucu donanım ve bilgilendirme':'kkd','İş kazası ve ramak kala':'kaza','Acil durum ve tatbikat':'acil','Tehlike bildirimi ve kontroller':'risk','Talimatlar ve afişler':'kkd'};
const bilgiDugme=(konu,ad)=>`<button type="button" class="ka-btn ka-btn--ghost isg-bilgi-btn" data-isg-bilgi="${esc(konu)}" aria-label="${esc(ad)} bilgisi" title="Mevzuat ve açıklama">ℹ️</button>`;
const kalin=v=>esc(v).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>');
function bilgiBlok(b){
 const [tur,a,x]=b;
 if(tur==='madde')return`<h4>${kalin(a)}</h4><ol class="isg-madde">${x.map(m=>`<li>${kalin(m)}</li>`).join('')}</ol>`;
 if(tur==='sure')return`<h4>${kalin(a)}</h4><dl class="isg-sure">${x.map(([k,v])=>`<div><dt>${kalin(k)}</dt><dd>${kalin(v)}</dd></div>`).join('')}</dl>`;
 if(tur==='dikkat')return`<div class="isg-dikkat"><h4>⚠️ ${kalin(a)}</h4><ul>${x.map(m=>`<li>${kalin(m)}</li>`).join('')}</ul></div>`;
 if(tur==='not')return`<div class="isg-not"><h4>📘 ${kalin(a)}</h4><p>${kalin(x)}</p></div>`;
 return`<p class="isg-dayanak"><b>Dayanak:</b> ${kalin(a)}</p>`;
}
function bilgiSekmesi(){
 return`<div class="se-sekme" role="navigation" aria-label="Konular">${VERI.bilgi.map(k=>`<button type="button" class="ka-tab isg-konu-cip isg-renk-${k.renk}" data-isg-bilgi="${k.id}">${k.simge} ${esc(k.ad)}</button>`).join('')}</div>`
 +VERI.bilgi.map(k=>`<article class="isg-konu isg-renk-${k.renk}" data-isg-konu="${k.id}"><h3>${k.simge} ${esc(k.ad)}</h3>${k.bloklar.map(bilgiBlok).join('')}</article>`).join('')
 +`<article class="isg-konu isg-renk-slate"><h3>🔗 Resmî kaynaklar</h3>${VERI.mevzuat.map(([ad,url,aciklama])=>`<p><a href="${esc(url)}" target="_blank" rel="noopener noreferrer"><b>${esc(ad)}</b></a><br>${esc(aciklama)}</p>`).join('')}<p class="isg-dayanak">Özet bilgidir; imzaya sunmadan önce güncel resmî metinle karşılaştırın.</p></article>`;
}
function ciz(zorla=false){
 const p=kokBul();if(!p)return;
 if(!VERI){p.querySelector('[data-isg-govde]').innerHTML='<p class="ka-muted">Yükleniyor…</p>';return}
 /* Yazı yazılırken form yeniden kurulmaz. */
 const a=document.activeElement;if(!zorla&&a&&p.contains(a)&&/^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName)&&a.type!=='checkbox')return;
 p.querySelector('[data-isg-sekmeler]').innerHTML=SEKMELER.map(([id,ad])=>`<button type="button" role="tab" class="ka-tab${id===S.sekme?' is-active':''}" aria-selected="${id===S.sekme}" data-isg-sekme="${id}">${ad}</button>`).join('');
 p.querySelector('[data-isg-govde]').innerHTML=(S.sekme==='bilgi'?'':antetKarti())+({belge:belgeSekmesi,risk:riskSekmesi,plan:planSekmesi,bakim:bakimSekmesi,bilgi:bilgiSekmesi})[S.sekme]();
}
const YENI={r:{bolum:'Genel bina',tehlike:'',risk:'',o:3,s:3,onlem:''},g:{ay:'Eylül',is_:'',sorumlu:'',dayanak:''},m:{ad:'',ay:12,son:''}};
function baglan(p){
 p.addEventListener('click',e=>{
  const x=e.target.closest('button');if(!x)return;const d=x.dataset;
  if(d.isgSekme){S.sekme=d.isgSekme;ciz(true)}
  else if(d.isgBilgi){S.sekme='bilgi';ciz(true);p.querySelector(`[data-isg-konu="${d.isgBilgi}"]`)?.scrollIntoView({behavior:'smooth',block:'start'})}
  else if(d.isgEkle){const id=yeniId();yaz(`${d.isgEkle}-${id}`,YENI[d.isgEkle],d.isgEkle!=='g');S.acik.add(`${d.isgEkle}-${id}`);ciz(true)}
  else if(d.isgSil){const k=x.closest('[data-isg-satir]');if(!global.confirm(`“${k.querySelector('summary b').textContent}” listeden çıkarılsın mı?`))return;yaz(`${d.isgSil}-${k.dataset.isgSatir}`,{silindi:true},d.isgSil!=='g');ciz(true)}
  else if(d.isgYazdir)yazdir(d.isgYazdir).catch(hata);
 });
 p.addEventListener('change',e=>{
  const x=e.target,d=x.dataset,belgeEl=x.closest('[data-isg-belge]'),satir=x.closest('[data-isg-satir]'),deger=x.type==='checkbox'?x.checked:x.value.trim();
  if(d.isgAntet){
   const a=antetAyari(),ek={[d.isgAntet]:deger};
   /* üst makam değişince yer adı kayıttaki il/ilçeden yeniden gelir */
   if(d.isgAntet==='ust')ek.yer=deger==='valilik'?a.il:a.ilce;
   yaz('antet',ek,true);x.blur?.();ciz(true);
  }else if(belgeEl){const k=`b-${belgeEl.dataset.isgBelge}`;
   if('isgHazir' in d){yaz(k,{hazir:x.checked});belgeEl.querySelector('summary small').textContent=x.checked?'Dosyada var':'Henüz dosyada yok'}
   else if(d.isgAlan)yaz(k,{alanlar:{...kayitlar()[k]?.alanlar,[d.isgAlan]:deger}});
  }else if(satir){
   const on=d.isgR!==undefined?'r':d.isgG!==undefined?'g':d.isgM!==undefined?'m':'';if(!on)return;
   const a=d.isgR??d.isgG??d.isgM;
   yaz(`${on}-${satir.dataset.isgSatir}`,{[a]:['o','s'].includes(a)||(on==='m'&&a==='ay')?Number(deger)||1:deger},on!=='g');
   if(x.type==='checkbox'||x.tagName==='SELECT'||x.type==='date'){x.blur?.();ciz(true)}
  }
 });
 p.addEventListener('toggle',e=>{const id=e.target.dataset?.isgAc;if(id)e.target.open?S.acik.add(id):S.acik.delete(id)},true);
}
const hata=e=>{console.error('[ISG]',e);global.toast?.(e?.message||'Çıktı hazırlanamadı.')};

/* ── çıktılar ── */
const STIL=`<style>
.ka-report .isg-r{font-size:10.5pt;color:#111;line-height:1.35}
.ka-report .isg-r h1{font-size:12.5pt;text-align:center;margin:0 0 5mm}
.ka-report .isg-r h2{font-size:11pt;margin:4mm 0 2mm;break-after:avoid;page-break-after:avoid}
.ka-report .isg-antet{text-align:center;font-weight:700;margin-bottom:6mm;text-wrap:balance}
.ka-report .isg-r p{text-align:justify;margin:0 0 3.5mm;white-space:pre-wrap}
.ka-report .isg-r ul{margin:0 0 4mm;padding-left:6mm}.ka-report .isg-r li{margin:0 0 1.8mm;break-inside:avoid;page-break-inside:avoid}
.ka-report .isg-r table{width:99.6%;margin:0 auto 4mm;border-collapse:collapse;table-layout:fixed}
.ka-report .isg-r th,.ka-report .isg-r td{border:1px solid #444;padding:1.4mm 1.8mm;text-align:left;vertical-align:middle;overflow-wrap:anywhere}
.ka-report .isg-r td{height:7mm}.ka-report .isg-r th{background:#e8eef6}.ka-report .isg-r thead{display:table-header-group}
.ka-report .isg-r tr{break-inside:avoid;page-break-inside:avoid}
.ka-report .isg-imza{display:flex;justify-content:space-around;gap:6mm;text-align:center;margin-top:10mm;break-inside:avoid;page-break-inside:avoid}
.ka-report .isg-sk{display:flex;justify-content:space-between}
.ka-report .isg-makam{text-align:center;font-weight:700;margin:8mm 0 5mm}
.ka-report .isg-sag{width:70mm;margin:9mm 0 0 auto;text-align:center;break-inside:avoid;page-break-inside:avoid}
.ka-report .isg-olur{width:65mm;margin:8mm auto 0;text-align:center;break-inside:avoid;page-break-inside:avoid}
.ka-report .isg-yeni{break-before:page;page-break-before:always}
.ka-report .isg-liste{font-size:9pt;line-height:1.2}
.ka-report .isg-liste td,.ka-report .isg-liste th{height:auto;padding:.7mm 1.4mm}
.ka-report .isg-liste .isg-antet{margin-bottom:3mm}.ka-report .isg-liste h1{margin-bottom:3mm}
.ka-report .isg-liste p{margin-bottom:2mm}.ka-report .isg-liste .isg-imza{margin-top:5mm}.ka-report .isg-liste table{margin-bottom:0}
.ka-report .isg-afis li{font-size:14pt;line-height:1.45;margin-bottom:3.5mm}
</style>`;
function tablo(bas,gen,l){return`<table><colgroup>${gen.map(g=>`<col style="width:${g}%">`).join('')}</colgroup><thead><tr>${bas.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${l.map(r=>`<tr>${r.map(c=>`<td>${c===''?'':esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`}
const antet=()=>`<div class="isg-antet">${antetSatirlari().map(esc).join('<br>')}</div>`;
const kisiKutusu=(ad,unvan)=>`<div>${ad?esc(ad):NOKTA}<br>${esc(unvan)}<br><br><br></div>`;
function blok([tur,x],d){
 const m=v=>esc(coz(v,d));
 if(tur==='p')return`<p>${m(x)}</p>`;
 if(tur==='h')return`<h2>${m(x)}</h2>`;
 if(tur==='l')return`<ul>${x.map(i=>`<li>${m(i)}</li>`).join('')}</ul>`;
 if(tur==='t'){
  let l=(x.satir||[]).map(r=>r.map(c=>String(c).replace(/\{(\w+)\}/g,(_,k)=>d[k]||'')));
  if(x.kisi)l=l.concat(calisanlar(x.kisi==='personel'?'personel':'tum').map(k=>x.bas.map((_,i)=>i===0?k.ad:i===1?k.gorev:'')));
  for(let i=0;i<(x.bos||0);i++)l.push(x.bas.map(()=>''));
  return tablo(x.bas,x.gen,l);
 }
 if(tur==='imza')return`<div class="isg-imza">${x.map(([ad,unvan])=>kisiKutusu(String(ad).replace(/\{(\w+)\}/g,(_,k)=>d[k]||''),unvan)).join('')}</div>`;
 if(tur==='sayi')return`<div class="isg-sk"><div>Sayı : ..............<br>Konu : ${m(x)}</div><div>${d.tarih?esc(d.tarih):'..... / ..... / 20.....'}</div></div>`;
 if(tur==='makam')return`<div class="isg-makam">${m(x)}</div>`;
 if(tur==='olur')return`<div class="isg-sag">${esc(d.vekil||NOKTA)}<br>Müdür Yardımcısı</div><div class="isg-olur">OLUR<br>..... / ..... / 20.....<br><br><br>${esc(d.mudur||NOKTA)}<br>Okul Müdürü</div>`;
 if(tur==='mudurImza')return`<div class="isg-sag">${esc(d.mudur||NOKTA)}<br>Okul Müdürü</div>`;
 if(tur==='teblig')return`<p style="margin-top:8mm">Okudum, anladım, bir örneğini aldım.</p>${tablo(['Adı soyadı','Tarih','İmza'],[50,22,28],[[x?coz(x,d):'','',''],...(x?[]:[['','',''],['','',''],['','','']])])}`;
 return'';
}
function belgeGovde(b){
 const d=degerler(b),ust=b.govde.some(x=>x[0]==='sayi');
 return`${antet()}${ust?'':`<h1>${esc(buyuk(b.baslik))}</h1>${d.tarih&&!b.govde.some(x=>JSON.stringify(x).includes('{tarih}'))?`<p style="text-align:right">Tarih: ${esc(d.tarih)}</p>`:''}`}${b.govde.map(x=>blok(x,d)).join('')}`;
}
/* Çıktı gövdesi; yazdırılacak bir şey yoksa hata verir. */
function cikti(tur){
 if(!VERI)throw new Error('İSG verisi henüz yüklenmedi.');
 let ad,govde,yatay=false;const s=sabitler();
 const imza=()=>`<div class="isg-imza">${kisiKutusu(s.vekil,'İşveren Vekili')}${kisiKutusu(s.mudur,'Okul Müdürü')}</div>`;
 const baslik=x=>`${antet()}<h1>${esc(s.yil)} ${x}</h1>`;
 if(tur.startsWith('b-')){const b=belgeler().find(x=>`b-${x.id}`===tur);if(!b)throw new Error('Belge bulunamadı.');ad=b.ad;govde=belgeGovde(b)}
 else if(tur==='pano'){ad='İSG Panosu Talimat ve Afişleri';govde=belgeler().filter(b=>b.id.startsWith('tal-')).map((b,i)=>`<div${i?' class="isg-yeni"':''}>${antet()}<h1>${esc(buyuk(b.baslik))}</h1>${b.govde.filter(x=>x[0]==='l').map(x=>blok(x,s)).join('')}</div>`).join('')}
 else if(tur==='kontrol'){const k=kayitlar();ad='İSG Dosyası Kontrol Listesi';govde=baslik('İSG DOSYASI KONTROL LİSTESİ')+tablo(['No','Bölüm','Belge','Var','Yok'],[5,36,47,6,6],belgeler().filter(b=>!b.id.startsWith('tal-')).map((b,i)=>[i+1,b.grup,b.ad,k[`b-${b.id}`]?.hazir?'✓':'',k[`b-${b.id}`]?.hazir?'':'✓']))+imza()}
 else if(tur==='risk'){const l=riskler();if(!l.length)throw new Error('Risk listesi boş.');ad='Risk Değerlendirme Formu';yatay=true;govde=baslik('RİSK DEĞERLENDİRME FORMU (5×5 MATRİS)')+`<p>Risk puanı = Olasılık × Şiddet. 1-2 Önemsiz · 3-6 Düşük · 8-12 Orta · 15-20 Yüksek · 25 Tolere edilemez.</p>`+tablo(['No','Bölüm','Tehlike','Olası sonuç','O','Ş','Puan','Düzey','Alınacak önlem','Sorumlu / termin'],[4,10,17,13,3,3,5,9,22,14],l.map((x,i)=>[i+1,x.bolum,x.tehlike,x.risk,x.o,x.s,x.o*x.s,duzey(x.o*x.s),x.onlem+(x.tamam?' (Alındı)':''),[x.sorumlu,trTarih(x.termin)].filter(Boolean).join(' / ')]))+imza()}
 else if(tur==='plan'){const l=gorevler();if(!l.length)throw new Error('Planda iş yok.');ad='İSG Yıllık Çalışma Planı';yatay=true;govde=baslik('İŞ SAĞLIĞI VE GÜVENLİĞİ YILLIK ÇALIŞMA PLANI')+tablo(['Ay','Yapılacak iş','Dayanak','Sorumlu','Durum'],[9,44,25,14,8],l.map(x=>[x.ay,x.is_,x.dayanak,x.sorumlu,x.tamam?'Yapıldı':'']))+imza()}
 else if(tur==='bakim'){const l=bakimlar().filter(x=>!x.yok);if(!l.length)throw new Error('Ekipman listesi boş.');ad='Periyodik Bakım Takip Çizelgesi';yatay=true;govde=baslik('PERİYODİK BAKIM VE KONTROL TAKİP ÇİZELGESİ')+tablo(['Ekipman','Süre (ay)','Son kontrol','Sonraki kontrol','Yapan firma / not','Dayanak'],[26,8,11,13,18,24],l.map(x=>[x.ad,x.ay,trTarih(x.son),trTarih(sonraki(x.son,x.ay)),x.not||'',x.dayanak||'']))+imza()}
 else throw new Error('Bilinmeyen çıktı.');
 const sinif=['kontrol','risk','plan','bakim'].includes(tur)?' isg-liste':tur==='pano'||tur.startsWith('b-tal-')?' isg-afis':'';
 return{ad,yatay,html:`<div class="isg-r${sinif}">${STIL}${govde}</div>`,yil:s.yil};
}
async function yazdir(tur){
 if(!global.ReportEngine?.printReport)throw new Error('Rapor motoru hazır değil.');
 const b=cikti(tur);
 return global.ReportEngine.printReport(b.ad,b.html,{fileName:`${b.yil} ${b.ad}`,yon:b.yatay?'yatay':'dikey',logoGoster:false,tarihGoster:false,baslikGoster:false,okulAdi:' ',akis:true,kenarBosluk:14,ozellestirilebilir:false,sablon:false});
}

function render(kok=document.getElementById('v2ModuleRoot')){
 if(!kok)return false;
 kok.innerHTML=`<section class="se-page" data-isg-page>
 <header><h2>İSG Dosyası</h2><p class="ka-muted">Okul iş sağlığı ve güvenliği: belgeler, risk değerlendirmesi, yıllık plan ve bakım takibi.</p></header>
 <div class="se-sekme" role="tablist" aria-label="Bölüm" data-isg-sekmeler></div>
 <div class="se-govde" data-isg-govde></div>
 </section>`;
 baglan(kokBul());return true;
}
async function veriYukle(){
 if(VERI)return VERI;
 const r=await fetch(VERI_YOLU);if(!r.ok)throw new Error('İSG verisi indirilemedi.');
 return VERI=await r.json();
}
function temizle(){unsubs.forEach(f=>{try{f()}catch(_){}});unsubs=[]}
function open(){
 temizle();
 S={sekme:'belge',yerel:{},acik:new Set()};
 const ok=render(),yenile=()=>{if(!kokBul())return temizle();ciz()};
 B.abonelik([TIP,'personel']).forEach(y=>{const u=global.AppStore?.subscribe?.(y,yenile);if(u)unsubs.push(u)});
 yenile();
 veriYukle().then(yenile).catch(hata);
 B.hazirla([TIP,'personel']).then(async()=>{yenile();if(navigator.onLine)try{await global.SyncEngine?.pull?.([TIP],{force:true})}catch(e){console.warn('[ISG/cek]',e?.message||e)}yenile()}).catch(hata);
 return ok;
}
global.IsgModule={open,render,ciz,yazdir,cikti,veriYukle,sonraki,duzey};
})(window);
