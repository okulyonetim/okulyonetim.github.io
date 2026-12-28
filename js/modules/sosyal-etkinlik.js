/* Koruk Asistan — Sosyal Etkinlik (Sosyal Etkinlikler Kurulu): kurul, yıllık plan, toplum hizmeti ve resmî çıktılar (kurul oluru, plan, çizelge, tutanak, olur yazıları).
 * Yalnız yönetim kullanır; her kayıt ayrı belgedir (oy_idariBilgiler/sosyal-…, tur:'sosyal'). */
(function(global){
'use strict';
if(global.SosyalEtkinlikModule)return;
const C=global.SosyalEtkinlikCore,B=global.SinifBaglam;
if(!C||!B)return;
const TIP='idariBilgiler';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const buyuk=v=>String(v||'').toLocaleUpperCase('tr');
const SEKMELER=[['kurul','Kurul'],['plan','Plan'],['toplum','Toplum'],['belge','Belgeler']];
const UYELER=[['baskan','Müdür yardımcısı (kurul başkanı)'],['o1','Öğretmen üye 1'],['o2','Öğretmen üye 2'],['o3','Öğretmen üye 3'],['g1','Öğrenci temsilcisi 1'],['g2','Öğrenci temsilcisi 2'],['veli','Veli temsilcisi']];
const gorevAdi=id=>id==='baskan'?'Müdür Yardımcısı (Başkan)':id.startsWith('o')?'Öğretmen üye':id.startsWith('g')?'Öğrenci temsilcisi':'Veli temsilcisi';
let S=null,unsubs=[];

const kokBul=()=>document.querySelector('#v2ModuleRoot [data-se-page]');
function kademeler(){
 const d=B.siniflar().liste.map(c=>B.duzeyOf(c.ad)),o=B.okulKaydi(),ad=String(o.okulAdi||o.ad||'').toLocaleLowerCase('tr');
 const l=['ilkokul','ortaokul'].filter(k=>d.some(x=>k==='ilkokul'?x>=1&&x<=4:x>=5)||!!o[`${k}Adi`]||ad.includes(k));
 return l.length?l:['ilkokul','ortaokul'];
}
const KADEME={ilkokul:'İlkokul',ortaokul:'Ortaokul'};
const ogretmenler=()=>[...new Set(B.rows('ogretmenler').map(t=>B.adBicimi(B.adSoyad(t))).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'tr'));
const yardimci=()=>B.adBicimi(B.adSoyad(B.rows('ogretmenler').find(t=>/yardımcı/i.test(`${t.unvan||''} ${t.gorev||''}`))||null));
const katalog=()=>global.BelirliGunlerCatalog?.CATALOG||[];
function durum(){
 const yil=B.egitimYili(),kayit=C.kayitlar(B.rows(TIP),yil,S.kademe);
 /* Henüz depoya yansımamış yazmalar ekranda korunur. */
 for(const [id,v] of Object.entries(S.yerel[S.kademe]||{}))kayit[id]={...kayit[id],...v};
 const kurul=kayit.kurul||{},uyeler={baskan:yardimci(),...(kurul.uyeler||{})};
 return{yil,kayit,kurul,uyeler,plan:C.plan(katalog(),kayit),toplum:C.toplum(kayit),gundem:C.GUNDEM.map(([b,k],i)=>[b,kurul.kararlar?.[i]??k])};
}
async function yaz(id,alanlar){
 const D=global.DeviceData,kol=global.COL?.[TIP];if(!D?.set||!kol){global.toast?.('Kayıt hazır değil; biraz sonra yeniden deneyin.');return}
 const yil=B.egitimYili(),kademe=S.kademe,yerel=S.yerel[kademe]||(S.yerel[kademe]={});
 yerel[id]={...yerel[id],...alanlar};
 try{await D.set(TIP,kol,C.kimlik(yil,kademe,id),{tur:'sosyal',yil,kademe,...alanlar,guncelleyen:String(B.user().adSoyad||B.user().ad||''),kayitZamani:new Date().toISOString()},{merge:true})}
 catch(e){console.error('[SosyalEtkinlik/kayıt]',e);global.toast?.('Kaydedilemedi: '+(e?.message||e))}
}
const yeniId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);

/* ── ekran ── */
const secenek=(l,v,bos)=>(bos?`<option value="">${bos}</option>`:'')+l.map(x=>`<option${x===v?' selected':''}>${esc(x)}</option>`).join('')+(v&&!l.includes(v)?`<option selected>${esc(v)}</option>`:'');
const alan=(ad,icerik)=>`<label class="ka-field"><span class="ka-field__label">${ad}</span>${icerik}</label>`;
const giris=(ozellik,v,ek='')=>`<input class="ka-input" ${ozellik} value="${esc(v||'')}" ${ek}>`;
const dugme=(ozellik,ad,tur='secondary')=>`<button type="button" class="ka-btn ka-btn--${tur}" ${ozellik}>${ad}</button>`;
function kurulHtml(d){
 const og=ogretmenler(),ayni=d.uyeler.baskan&&d.uyeler.baskan===B.okulMuduru();
 return`<article class="ka-card"><div class="ka-card__body ka-stack">${UYELER.map(([id,ad])=>alan(ad,id==='baskan'||id[0]==='o'?`<select class="ka-select" data-se-uye="${id}">${secenek(og,d.uyeler[id],'Seçin…')}</select>`:giris(`data-se-uye="${id}"`,d.uyeler[id],`list="se-${id[0]==='g'?'ogrenciler':'veliler'}" placeholder="Ad soyad"`))).join('')}
 ${ayni?'<p class="se-uyari">Kurul başkanı ile okul müdürü aynı kişi görünüyor. Başkan müdür yardımcısı olmalı.</p>':''}</div></article>
 <article class="ka-card"><div class="ka-card__body ka-stack"><h3>Sene başı toplantısı</h3>${alan('Tarih',giris('data-se-top="tarih"',d.kurul.tarih,'type="date"'))}${alan('Saat',giris('data-se-top="saat"',d.kurul.saat||'14:00','type="time"'))}${alan('Yer',giris('data-se-top="yer"',d.kurul.yer||'Öğretmenler Odası'))}
 <details${S.acik.has('gundem')?' open':''} data-se-ac="gundem"><summary>Gündem kararları</summary><div class="ka-stack">${d.gundem.map(([b,k],i)=>alan(`${i+1}. ${b}`,`<textarea class="ka-textarea" rows="3" data-se-karar="${i}">${esc(k)}</textarea>`)).join('')}</div></details></div></article>`;
}
function planHtml(d){
 const l=d.plan.filter(x=>x.ay===S.ay),og=ogretmenler();
 return`<div class="se-ay">${dugme('data-se-ay="-1" aria-label="Önceki ay"','‹','ghost')}<b>${S.ay}</b>${dugme('data-se-ay="1" aria-label="Sonraki ay"','›','ghost')}</div>
 ${l.map(x=>`<details class="ka-card se-kayit" data-se-f="${esc(x.id)}" data-se-ac="${esc(x.id)}"${S.acik.has(x.id)?' open':''}><summary><b>${esc(x.ad)}</b><small>${esc([x.tarih||x.alan,x.sorumlu||'Sorumlu atanmadı'].join(' · '))}</small></summary><div class="ka-stack">
 ${alan('Faaliyet',giris('data-se-alan="ad"',x.ad))}${alan('Tarih',giris('data-se-alan="tarih"',x.tarih,'placeholder="Ör. 21 Ekim"'))}${alan('Alan',`<select class="ka-select" data-se-alan="alan">${secenek(C.ALANLAR,x.alan)}</select>`)}${alan('Sorumlu öğretmen',`<select class="ka-select" data-se-alan="sorumlu">${secenek(og,x.sorumlu,'Seçin…')}</select>`)}${alan('Katılacaklar',giris('data-se-alan="katilan"',x.katilan,'placeholder="Ör. 5-8. sınıflar"'))}
 ${dugme('data-se-sil="f"','Plandan çıkar','ghost')}</div></details>`).join('')||'<p class="ka-muted">Bu ayda faaliyet yok.</p>'}
 <article class="ka-card"><div class="ka-card__body ka-stack"><h3>${S.ay} ayına ekle</h3>
 ${alan('Öneriden seç',`<select class="ka-select" data-se-oneri><option value="">Seçin…</option>${Object.entries(C.ONERILER).map(([a,x])=>`<optgroup label="${a}">${x.map(o=>`<option value="${esc(a)}|${esc(o)}">${esc(o)}</option>`).join('')}</optgroup>`).join('')}</select>`)}
 ${alan('Ya da kendiniz yazın',giris('data-se-yeni','', 'placeholder="Faaliyet adı"'))}${dugme('data-se-ekle','Ekle','primary')}</div></article>`;
}
function toplumHtml(d){
 const og=ogretmenler();
 return`${d.toplum.map(x=>`<details class="ka-card se-kayit" data-se-t="${esc(x.id)}" data-se-ac="${esc(x.id)}"${S.acik.has(x.id)?' open':''}><summary><b>${esc(x.ad)}</b><small>${esc([x.alan,x.ay,x.durum||'Planlandı'].join(' · '))}</small></summary><div class="ka-stack">
 ${alan('Çalışma',giris('data-se-alan="ad"',x.ad))}${alan('Alan',`<select class="ka-select" data-se-alan="alan">${secenek(C.TOPLUM_ALANLARI,x.alan)}</select>`)}${alan('Zamanı',`<select class="ka-select" data-se-alan="ay">${secenek(C.AYLAR,x.ay)}</select>`)}${alan('Sorumlu öğretmen',`<select class="ka-select" data-se-alan="sorumlu">${secenek(og,x.sorumlu,'Seçin…')}</select>`)}${alan('Durum',`<select class="ka-select" data-se-alan="durum">${secenek(['Planlandı','Yapıldı'],x.durum||'Planlandı')}</select>`)}
 ${dugme('data-se-sil="t"','Sil','ghost')}</div></details>`).join('')||'<p class="ka-muted">Henüz toplum hizmeti çalışması yok.</p>'}
 <article class="ka-card"><div class="ka-card__body ka-stack"><h3>Çalışma ekle</h3>${alan('Alan',`<select class="ka-select" data-se-talan>${secenek(C.TOPLUM_ALANLARI,'Çevre')}</select>`)}${alan('Çalışma',giris('data-se-tyeni','','list="se-toplum" placeholder="Çalışmanın adı"'))}${alan('Zamanı',`<select class="ka-select" data-se-tay>${secenek(C.AYLAR,S.ay)}</select>`)}${dugme('data-se-tekle','Ekle','primary')}</div></article>
 <datalist id="se-toplum">${C.ONERILER['Toplum hizmeti'].map(o=>`<option value="${esc(o)}">`).join('')}</datalist>`;
}
function belgeHtml(d){
 const ayPlan=d.plan.filter(x=>x.ay===S.ay);
 return`<article class="ka-card"><div class="ka-card__body ka-stack"><h3>Kurul belgeleri</h3>${[['olur','Kurul oluru'],['plan','Yıllık çalışma planı'],['toplum','Toplum hizmeti çizelgesi'],['tutanak','Kurul tutanağı']].map(([id,ad])=>dugme(`data-se-yazdir="${id}"`,ad)).join('')}</div></article>
 <article class="ka-card"><div class="ka-card__body ka-stack"><h3>Olur yazısı</h3>
 ${alan('Kapsam',`<select class="ka-select" data-se-kapsam>${[['aylik','Aylık toplu'],['tek','Tek etkinlik'],['yillik','Yıllık genel']].map(([v,a])=>`<option value="${v}"${S.kapsam===v?' selected':''}>${a}</option>`).join('')}</select>`)}
 ${S.kapsam==='yillik'?'':alan('Ay',`<select class="ka-select" data-se-oay>${secenek(C.AYLAR,S.ay)}</select>`)}
 ${S.kapsam==='tek'?alan('Etkinlik',`<select class="ka-select" data-se-etkinlik>${ayPlan.map(x=>`<option value="${esc(x.id)}"${S.etkinlik===x.id?' selected':''}>${esc(x.ad)}</option>`).join('')}</select>`):''}
 ${dugme('data-se-yazdir="yazi"','Olur yazısını hazırla','primary')}<p class="ka-muted">Tarih, sorumlu ve katılacaklar Plan sekmesindeki kayıttan gelir.</p></div></article>`;
}
function ciz(){
 const p=kokBul();if(!p)return;
 /* Yazı yazılırken form yeniden kurulmaz. */
 const a=document.activeElement;if(a&&p.contains(a)&&(a.tagName==='TEXTAREA'||a.tagName==='INPUT'))return;
 const d=durum(),ks=kademeler();
 p.querySelector('[data-se-kademe]').innerHTML=ks.length>1?ks.map(k=>`<button type="button" role="tab" class="ka-tab${k===S.kademe?' is-active':''}" aria-selected="${k===S.kademe}" data-se-k="${k}">${KADEME[k]}</button>`).join(''):`<b>${KADEME[S.kademe]} · ${d.yil}</b>`;
 p.querySelector('[data-se-sekmeler]').innerHTML=SEKMELER.map(([id,ad])=>`<button type="button" role="tab" class="ka-tab${id===S.sekme?' is-active':''}" aria-selected="${id===S.sekme}" data-se-sekme="${id}">${ad}</button>`).join('');
 const liste=(id,l)=>`<datalist id="${id}">${[...new Set(l.filter(Boolean))].map(x=>`<option value="${esc(x)}">`).join('')}</datalist>`;
 const veliler=B.rows('veliler');
 p.querySelector('[data-se-govde]').innerHTML=({kurul:kurulHtml,plan:planHtml,toplum:toplumHtml,belge:belgeHtml})[S.sekme](d)+(S.sekme==='kurul'?liste('se-ogrenciler',veliler.map(v=>B.adBicimi(v.ogrenciAdi)))+liste('se-veliler',veliler.map(v=>B.adBicimi(v.veliAdi))):'');
}
function ekle(){
 const p=kokBul(),oneri=p.querySelector('[data-se-oneri]').value,yeni=p.querySelector('[data-se-yeni]').value.trim();
 if(!oneri&&!yeni){global.toast?.('Öneri seçin ya da faaliyet adını yazın.');return}
 const [a,ad]=yeni?['Sosyal',yeni]:oneri.split('|'),id=yeniId();
 yaz(`f_${id}`,{ay:S.ay,ad,alan:a});document.activeElement?.blur?.();S.acik.add(id);ciz();
}
function baglan(p){
 p.addEventListener('click',e=>{
  const x=e.target.closest('button');if(!x)return;const d=x.dataset;
  if(d.seK){S.kademe=d.seK;ciz()}
  else if(d.seSekme){S.sekme=d.seSekme;ciz()}
  else if(d.seAy){S.ay=C.AYLAR[(C.AYLAR.indexOf(S.ay)+Number(d.seAy)+10)%10];ciz()}
  else if('seEkle' in d)ekle();
  else if('seTekle' in d){
   const ad=p.querySelector('[data-se-tyeni]').value.trim();if(!ad){global.toast?.('Çalışmanın adını yazın.');return}
   yaz(`t_${yeniId()}`,{ad,alan:p.querySelector('[data-se-talan]').value,ay:p.querySelector('[data-se-tay]').value,durum:'Planlandı'});ciz();
  }
  else if(d.seSil){
   const k=x.closest('[data-se-f],[data-se-t]'),id=k.dataset.seF??k.dataset.seT;
   if(!global.confirm(`“${k.querySelector('summary b').textContent}” ${d.seSil==='f'?'plandan çıkarılsın mı?':'silinsin mi?'}`))return;
   yaz(`${d.seSil}_${id}`,{silindi:true});ciz();
  }
  else if(d.seYazdir)yazdir(d.seYazdir).catch(hata);
 });
 p.addEventListener('change',e=>{
  const x=e.target,d=x.dataset,k=x.closest('[data-se-f],[data-se-t]');
  if(d.seUye){yaz('kurul',{uyeler:{...durum().uyeler,[d.seUye]:x.value.trim()}});if(d.seUye==='baskan')ciz()}
  else if(d.seTop)yaz('kurul',{[d.seTop]:x.value});
  else if(d.seKarar!==undefined)yaz('kurul',{kararlar:{...durum().kurul.kararlar,[d.seKarar]:x.value.trim()}});
  else if(d.seAlan&&k){
   const f=k.dataset.seF!==undefined,id=f?k.dataset.seF:k.dataset.seT,once=(f?durum().plan:durum().toplum).find(y=>y.id===id);
   if(d.seAlan==='ad'&&!x.value.trim()){x.value=once?.ad||'';return}
   yaz(`${f?'f':'t'}_${id}`,{...(f?{ay:once.ay,ad:once.ad}:{}),[d.seAlan]:x.value.trim()});
   const s=k.querySelector('summary'),y=(f?durum().plan:durum().toplum).find(z=>z.id===id);
   if(s&&y){s.querySelector('b').textContent=y.ad;s.querySelector('small').textContent=(f?[y.tarih||y.alan,y.sorumlu||'Sorumlu atanmadı']:[y.alan,y.ay,y.durum||'Planlandı']).join(' · ')}
  }
  else if('seKapsam' in d){S.kapsam=x.value;ciz()}
  else if('seOay' in d){S.ay=x.value;ciz()}
  else if('seEtkinlik' in d)S.etkinlik=x.value;
 });
 p.addEventListener('toggle',e=>{const id=e.target.dataset?.seAc;if(id)e.target.open?S.acik.add(id):S.acik.delete(id)},true);
}
const hata=e=>{console.error('[SosyalEtkinlik]',e);global.toast?.(e?.message||'Çıktı hazırlanamadı.')};

/* ── çıktılar ── */
const STIL=`<style>
.ka-report .se-r{font-size:11pt;color:#111}
.ka-report .se-r h1{font-size:13pt;text-align:center;margin:0 0 5mm}
.ka-report .se-antet{text-align:center;font-weight:700;margin-bottom:7mm}
.ka-report .se-sk{display:flex;justify-content:space-between}
.ka-report .se-makam{text-align:center;font-weight:700;margin:8mm 0 5mm}
.ka-report .se-r p{text-align:justify;line-height:1.4;margin:0 0 4mm}
.ka-report .se-r table{width:99.6%;margin:0 auto;border-collapse:collapse;table-layout:fixed}
.ka-report .se-r th,.ka-report .se-r td{border:1px solid #444;padding:1mm 2mm;text-align:left;vertical-align:middle;overflow-wrap:anywhere}
.ka-report .se-r th{background:#e8eef6}.ka-report .se-r thead{display:table-header-group}
.ka-report .se-r tbody.se-ay,.ka-report .se-r tr{break-inside:avoid;page-break-inside:avoid}
.ka-report .se-r td.se-ayad{font-weight:700;text-align:center;background:#f5f7fa}
.ka-report .se-sag{width:75mm;margin:10mm 0 0 auto;text-align:center;break-inside:avoid;page-break-inside:avoid}
.ka-report .se-olur{width:65mm;margin:8mm auto 0;text-align:center;break-inside:avoid;page-break-inside:avoid}
.ka-report .se-imza{display:flex;justify-content:space-between;text-align:center;margin:9mm 12mm 0;break-inside:avoid;page-break-inside:avoid}
.ka-report .se-uyeler{display:grid;grid-template-columns:repeat(4,1fr);gap:13mm 3mm;text-align:center;margin-top:14mm;break-inside:avoid;page-break-inside:avoid}
.ka-report .se-m{margin:0 0 3mm;break-inside:avoid;page-break-inside:avoid}
</style>`;
const tablo=(h,w,satirlar)=>`<table><colgroup>${w.map(g=>`<col style="width:${g}%">`).join('')}</colgroup><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${satirlar.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const tarihYaz=v=>v?String(v).split('-').reverse().join('.'):'..... / ..... / 20.....';
/* Belge gövdesi; yazdırılacak bir şey yoksa hata verir. */
function belge(tur){
 const d=durum(),okul=B.okulAdi(S.kademe==='ortaokul'?5:1),o=B.okulKaydi(),mudur=esc(B.okulMuduru()),baskan=esc(d.uyeler.baskan||'');
 const ilce=o.ilce||o.ilceAdi||'',il=o.il||o.ilAdi||'',yer=ilce?`${buyuk(ilce)} KAYMAKAMLIĞI`:il?`${buyuk(il)} VALİLİĞİ`:'';
 const antet=`<div class="se-antet">T.C.<br>${yer?esc(yer)+'<br>':''}${esc(buyuk(okul))} MÜDÜRLÜĞÜ</div>`;
 const yazi=(konu,govde,ek='')=>`${antet}<div class="se-sk"><div>Sayı : ..............<br>Konu : ${esc(konu)}</div><div>..... / ..... / 20.....</div></div><div class="se-makam">MÜDÜRLÜK MAKAMINA</div>${govde}<p style="margin-top:6mm">Uygun görüşle olurlarınıza arz ederim.</p><div class="se-sag">${baskan}<br>Müdür Yardımcısı<br>Sosyal Etkinlikler Kurulu Başkanı</div><div class="se-olur">OLUR<br>..... / ..... / 20.....<br><br><br>${mudur}<br>Okul Müdürü</div>${ek}`;
 const imza=(sag='')=>`<div class="se-imza"><div>${baskan}<br>Kurul Başkanı</div><div>${sag}${mudur}<br>Okul Müdürü</div></div>`;
 const baslik=ad=>`<h1>${esc(buyuk(okul))}<br>${d.yil} ${ad}</h1>`;
 const uyeler=UYELER.map(([id])=>[gorevAdi(id),d.uyeler[id]||'']);
 let ad,govde,yatay=false;
 if(tur==='olur'){ad='Sosyal Etkinlikler Kurulu Oluru';govde=yazi('Sosyal Etkinlikler Kurulu ve yıllık plan',`<p>${d.yil} eğitim öğretim yılında yapılacak sosyal etkinlikleri planlamak ve izlemek üzere aşağıda adları yazılı üyelerden Sosyal Etkinlikler Kurulu oluşturulması uygun görülmektedir. Sosyal Etkinlik Yıllık Çalışma Planı ektedir.</p>${tablo(['No','Görevi','Adı soyadı'],[8,46,46],uyeler.map(([g,a],i)=>[i+1,g,esc(a)]))}`,'<p style="margin-top:10mm">Ek: 1) Yıllık çalışma planı 2) Kurul toplantı tutanağı</p>')}
 else if(tur==='plan'){
  ad='Sosyal Etkinlik Yıllık Çalışma Planı';yatay=true;
  const aylar=C.AYLAR.map(a=>[a,d.plan.filter(x=>x.ay===a)]).filter(([,l])=>l.length);
  if(!aylar.length)throw new Error('Planda faaliyet yok.');
  govde=`${baslik('SOSYAL ETKİNLİK YILLIK ÇALIŞMA PLANI')}<table><colgroup>${[10,42,15,14,19].map(g=>`<col style="width:${g}%">`).join('')}</colgroup><thead><tr><th>Ay</th><th>Faaliyet</th><th>Tarih</th><th>Alan</th><th>Sorumlu</th></tr></thead>${aylar.map(([a,l])=>`<tbody class="se-ay">${l.map((x,i)=>`<tr>${i?'':`<td class="se-ayad" rowspan="${l.length}">${buyuk(a)}</td>`}<td>${esc(x.ad)}</td><td>${esc(x.tarih||'')}</td><td>${esc(x.alan)}</td><td>${esc(x.sorumlu||'')}</td></tr>`).join('')}</tbody>`).join('')}</table>${imza('UYGUNDUR<br>..... / ..... / 20.....<br><br>')}`;
 }
 else if(tur==='toplum'){
  ad='Toplum Hizmeti Çalışmaları Çizelgesi';yatay=true;
  if(!d.toplum.length)throw new Error('Önce Toplum sekmesinden çalışma ekleyin.');
  govde=baslik('TOPLUM HİZMETİ ÇALIŞMALARI ÇİZELGESİ')+tablo(['No','Çalışma alanı','Çalışma','Sorumlu','Zamanı','Durum'],[5,16,40,19,10,10],d.toplum.map((x,i)=>[i+1,esc(x.alan),esc(x.ad),esc(x.sorumlu||''),x.ay,esc(x.durum||'Planlandı')]))+imza();
 }
 else if(tur==='tutanak'){
  ad='Sosyal Etkinlikler Kurulu Toplantı Tutanağı';
  govde=`${antet}<h1>SOSYAL ETKİNLİKLER KURULU<br>SENE BAŞI TOPLANTI TUTANAĞI</h1><p>Toplantı no: 1 &nbsp; Tarih: ${tarihYaz(d.kurul.tarih)} &nbsp; Saat: ${esc(d.kurul.saat||'14:00')} &nbsp; Yer: ${esc(d.kurul.yer||'Öğretmenler Odası')}</p>${d.gundem.map(([b,k],i)=>`<div class="se-m"><b>Gündem ${i+1}: ${esc(b)}</b><br>Karar: ${esc(k)}</div>`).join('')}<div class="se-uyeler">${uyeler.map(([g,a])=>`<div>${esc(a)||'&nbsp;'}<br><small>${g}</small></div>`).join('')}</div><div class="se-olur">UYGUNDUR<br><br><br>${mudur}<br>Okul Müdürü</div>`;
 }
 else if(S.kapsam==='yillik'){
  ad='Yıllık Sosyal Etkinlik Oluru';
  govde=yazi(`${d.yil} sosyal etkinlikleri`,`<p>${d.yil} eğitim öğretim yılında okulumuzda yapılacak sosyal etkinlikler, Millî Eğitim Bakanlığı Eğitim Kurumları Sosyal Etkinlikler Yönetmeliği doğrultusunda hazırlanan Sosyal Etkinlik Yıllık Çalışma Planı ile öğrenci kulüplerinin yıllık çalışma planlarında belirlenmiştir. Etkinliklerin sorumlu öğretmenlerin gözetiminde yürütülmesi ve e-Okul Sosyal Etkinlik Modülüne zamanında işlenmesi planlanmaktadır. Okul dışında yapılacak gezi ve etkinlikler için ayrıca izin alınacaktır.</p>`,'<p style="margin-top:10mm">Ek: 1) Sosyal etkinlik yıllık çalışma planı 2) Öğrenci kulüpleri yıllık çalışma planları</p>');
 }
 else{
  const ayPlan=d.plan.filter(x=>x.ay===S.ay),l=S.kapsam==='tek'?[ayPlan.find(x=>x.id===S.etkinlik)||ayPlan[0]].filter(Boolean):ayPlan;
  if(!l.length)throw new Error(`${S.ay} ayında planda etkinlik yok.`);
  ad=S.kapsam==='tek'?`Etkinlik Oluru - ${l[0].ad}`:`${S.ay} Ayı Etkinlik Oluru`;
  const ayKucuk=S.ay.toLocaleLowerCase('tr');
  govde=yazi(S.kapsam==='tek'?'Sosyal etkinlik onayı':`${S.ay} ayı sosyal etkinlikleri`,`<p>Sosyal Etkinlik Yıllık Çalışma Planında ${S.kapsam==='tek'?'yer alan aşağıdaki sosyal etkinliğin':`${ayKucuk} ayı için yer alan aşağıdaki sosyal etkinliklerin`}, sorumlu öğretmen gözetiminde yapılması planlanmaktadır.</p>${tablo(['No','Etkinlik','Alan','Tarih','Sorumlu','Katılacaklar'],[6,30,14,15,20,15],l.map((x,i)=>[i+1,esc(x.ad),esc(x.alan),esc(x.tarih||''),esc(x.sorumlu||''),esc(x.katilan||'')]))}`);
 }
 return{ad,yatay,html:`<div class="se-r">${STIL}${govde}</div>`,yil:d.yil};
}
async function yazdir(tur){
 if(!global.ReportEngine?.printReport)throw new Error('Rapor motoru hazır değil.');
 const b=belge(tur);
 return global.ReportEngine.printReport(b.ad,b.html,{fileName:`${b.yil} ${KADEME[S.kademe]} ${b.ad}`,yon:b.yatay?'yatay':'dikey',logoGoster:false,tarihGoster:false,baslikGoster:false,okulAdi:' ',duzey:S.kademe==='ortaokul'?5:1,akis:true,kenarBosluk:12,ozellestirilebilir:false,sablon:false});
}

function render(kok=document.getElementById('v2ModuleRoot')){
 if(!kok)return false;
 kok.innerHTML=`<section class="se-page" data-se-page>
 <header><h2>Sosyal Etkinlik</h2><p class="ka-muted">Sosyal Etkinlikler Kurulu, yıllık plan, toplum hizmeti ve belgeler.</p></header>
 <div class="se-sekme" role="tablist" aria-label="Kademe" data-se-kademe></div>
 <div class="se-sekme" role="tablist" aria-label="Bölüm" data-se-sekmeler></div>
 <div class="se-govde" data-se-govde></div>
 </section>`;
 baglan(kokBul());return true;
}
function temizle(){unsubs.forEach(f=>{try{f()}catch(_){}});unsubs=[]}
function open(){
 temizle();
 const ay=new Date().getMonth();
 S={kademe:kademeler()[0],sekme:'kurul',ay:C.AYLAR[ay>=8?ay-8:ay<=5?ay+4:0],kapsam:'aylik',etkinlik:'',yerel:{},acik:new Set()};
 const ok=render(),yenile=()=>{if(!kokBul())return temizle();if(!kademeler().includes(S.kademe))S.kademe=kademeler()[0];ciz()};
 B.abonelik([TIP]).forEach(y=>{const u=global.AppStore?.subscribe?.(y,yenile);if(u)unsubs.push(u)});
 yenile();
 B.hazirla([TIP]).then(async()=>{yenile();if(navigator.onLine)try{await global.SyncEngine?.pull?.([TIP],{force:true})}catch(e){console.warn('[SosyalEtkinlik/cek]',e?.message||e)}yenile()}).catch(hata);
 return ok;
}
global.SosyalEtkinlikModule={open,render,ciz,yazdir,belge,durum};
})(window);
