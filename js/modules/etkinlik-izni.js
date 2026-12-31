/* Koruk Asistan — Etkinlik Dilekçesi ve Oluru
 * Kulüp ya da sınıf etkinliği için öğretmenin izin dilekçesi, idarenin olur yazısı ve katılacak öğrenci listesi. Birden çok etkinlik tek belgede toplanır.
 * Danışman, üyeler ve etkinlik önerileri kulüp kaydından ve kulübün yıllık planından (data/kulup/etkinlikler.json) gelir; belge metinleri etkinlik-izni-core.js'tedir.
 * Tema, alt hedef, kategori, kurum ve onay alanları e-Okul Sosyal Etkinlik ekranındakilerdir; sayfanın altındaki özet onları e-Okul'daki sırayla verir.
 * Kayıt oy_dilekceKayitlari'ndadır (tur:'etkinlik'): öğretmen kendininkini, yönetici hepsini görür; yönetici aynı kayıttan oluru yazar, tarih ve sayısını girer. */
(function(global){
'use strict';
if(global.EtkinlikIzniModule)return;
const C=global.EtkinlikIzniCore,B=global.SinifBaglam,K=global.KulupCore;
if(!C||!B||!K)throw new Error('Etkinlik dilekçesi bileşenleri yüklenmeden açılamaz.');
const T='dilekceKayitlari';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast=m=>global.toast?.(m);
const bugun=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`};
let S=null,unsubs=[],oneriler=null,katalog=null;
const kok=()=>document.querySelector('#v2ModuleRoot [data-ei-page]');
const yonetici=()=>B.isManager();

/* ── kulüp, sınıf ve kişiler ── */
const kulupAdi=k=>K.kulupAdi(k?.ad||k?.kulupAdi);
const kulupler=()=>B.rows('sosyalKulupler').filter(k=>k.aktif!==false&&kulupAdi(k)&&(yonetici()||K.kulupBenim(k,B.teacherId()))).sort((a,b)=>kulupAdi(a).localeCompare(kulupAdi(b),'tr'));
const kulupBul=id=>B.rows('sosyalKulupler').find(k=>String(k.id)===String(id))||null;
/* Etkinliği düzenleyen kulüpler: dilekçenin kulübü her zaman ilk sıradadır, ötekiler etkinlikte seçilir. */
const tumKulupler=()=>B.rows('sosyalKulupler').filter(k=>k.aktif!==false&&kulupAdi(k)).map(k=>({id:String(k.id),ad:kulupAdi(k)})).sort((a,b)=>a.ad.localeCompare(b.ad,'tr'));
const duzenleyenler=(k,e)=>[...new Set([...(k.kapsam==='kulup'&&k.kulupId?[k.kulupId]:[]),...e.kulupler])].map(id=>kulupAdi(kulupBul(id))).filter(Boolean);
const siniflar=()=>B.rows('siniflar').map(c=>({id:String(c.id),ad:String(c.ad||c.sinifAdi||'').trim(),ogretmenId:String(c.sinifOgretmeniId||c.ogretmenId||'')})).filter(c=>c.ad).sort((a,b)=>a.ad.localeCompare(b.ad,'tr',{numeric:true}));
const sinifBul=id=>siniflar().find(c=>c.id===String(id))||null;
const ogretmenAdi=id=>B.adBicimi(B.adSoyad(B.rows('ogretmenler').find(t=>String(t.id)===String(id))));
const ogretmenler=()=>[...new Set(B.rows('ogretmenler').map(t=>B.adBicimi(B.adSoyad(t))).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'tr'));
const yardimcilar=()=>B.rows('ogretmenler').filter(t=>/yardımcı/i.test(`${t.unvan||''} ${t.gorev||''}`)).map(t=>B.adBicimi(B.adSoyad(t))).filter(Boolean);
function sorumluAdi(k){
 const ben=ogretmenAdi(B.teacherId());
 if(k.kapsam==='kulup'){const d=K.kulupOgretmenIdleri(kulupBul(k.kulupId));return d.includes(B.teacherId())?ben:ogretmenAdi(d[0])}
 return yonetici()?ogretmenAdi(sinifBul(k.sinifId)?.ogretmenId):ben||ogretmenAdi(sinifBul(k.sinifId)?.ogretmenId);
}
const sirala=l=>l.sort((a,b)=>a.sinif.localeCompare(b.sinif,'tr',{numeric:true})||Number(a.no||0)-Number(b.no||0)||a.ad.localeCompare(b.ad,'tr'));
function ogrenciler(suz){
 const ad=new Map(siniflar().map(c=>[c.id,c.ad]));
 return sirala(B.rows('veliler').filter(v=>String(v.ogrenciAdi||v.adSoyad||'').trim()&&suz(v)).map(v=>({id:String(v.id),ad:B.adBicimi(v.ogrenciAdi||v.adSoyad),no:String(v.ogrenciNo||v.no||'').trim(),sinif:ad.get(String(v.sinifId))||''})));
}
const varsayilanOgrenciler=k=>k.kapsam==='kulup'?(k.kulupId?ogrenciler(v=>String(v.kulupId||'')===String(k.kulupId)):[]):(k.sinifId?ogrenciler(v=>String(v.sinifId||'')===String(k.sinifId)):[]);
const katilanlar=(k,e)=>e.ogr?(s=>ogrenciler(v=>s.has(String(v.id))))(new Set(e.ogr)):varsayilanOgrenciler(k);
function duzey(k){
 if(k.kapsam==='sinif')return B.duzeyOf(sinifBul(k.sinifId)?.ad);
 const kl=kulupBul(k.kulupId),ids=Array.isArray(kl?.sinifIdler)?kl.sinifIdler:[];
 const kd=K.kulupKademesi(ids.map(i=>B.duzeyOf(sinifBul(i)?.ad)))||K.kulupKademesi(varsayilanOgrenciler(k).map(o=>B.duzeyOf(o.sinif)));
 return kd==='ilkokul'?1:kd==='ortaokul'?5:0;
}

/* ── belge başlığı: okul adı ve üst makam ──
 * okul: '' → kulübün ya da sınıfın kademesine göre; makam: '' → ilçe varsa kaymakamlık, yoksa valilik, '-' → yazılmaz; diğer değerler olduğu gibi basılır. */
const buyuk=v=>String(v||'').trim().toLocaleUpperCase('tr');
const okullar=()=>[...new Set([B.okulAdi(5),B.okulAdi(1),String(B.okulKaydi().okulAdi||B.okulKaydi().ad||'').trim()].filter(Boolean))];
const makamlar=()=>{const o=B.okulKaydi(),ilce=buyuk(o.ilce||o.ilceAdi),il=buyuk(o.il||o.ilAdi);return[ilce&&`${ilce} KAYMAKAMLIĞI`,il&&`${il} VALİLİĞİ`].filter(Boolean)};
const okulu=k=>k.okul||B.okulAdi(duzey(k));
const makami=k=>k.makam==='-'?'':k.makam||makamlar()[0]||'';

/* ── plan önerileri ── */
async function onerileriYukle(){
 if(oneriler)return;
 try{const [o,k]=await Promise.all(['etkinlikler','katalog'].map(a=>global.fetch(`./data/kulup/${a}.json`).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()})));oneriler=o;katalog=k}
 catch(e){console.warn('[Etkinlik izni/öneriler]',e?.message||e)}
}
/* → [[ay, ad, alt hedef, tarih yazısı]] */
function planOnerileri(k){
 if(k.kapsam==='kulup'){
  const kl=kulupBul(k.kulupId);if(!kl||!oneriler)return[];
  let es='';try{es=K.deger(K.durumTemizle(JSON.parse(global.KaPrefs?.get?.(K.durumAnahtari(k.kulupId,B.egitimYili()),'')||'null')),'eslesme')}catch(_){}
  return oneriler[K.katalogBul(kl,katalog,{[kl.id]:es})?.id]||[];
 }
 const SE=global.SosyalEtkinlikCore;if(!SE)return[];
 return SE.plan(global.BelirliGunlerCatalog?.CATALOG,SE.kayitlar(yonetici()?B.rows('idariBilgiler'):[],B.egitimYili(),duzey(k)>=5?'ortaokul':'ilkokul')).map(x=>[x.ay,x.ad,'',x.tarih]);
}

/* ── kayıtlar ── */
const kayitlar=()=>B.rows(T).filter(x=>x.tur==='etkinlik'&&(yonetici()||x.olusturanUid===B.user().uid)).sort((a,b)=>String(b.tarih||'').localeCompare(String(a.tarih||''))||String(b.eklenmeTarihi||'').localeCompare(String(a.eklenmeTarihi||'')));
const hedefAdi=k=>k.kapsam==='kulup'?kulupAdi(kulupBul(k.kulupId))||k.hedef||'':sinifBul(k.sinifId)?.ad||k.hedef||'';
function yeni(kapsam,kulupId=''){
 const kl=kulupler(),benim=siniflar().find(c=>c.ogretmenId&&c.ogretmenId===B.teacherId());
 const k={id:'',kapsam,kulupId:kapsam==='kulup'?String(kulupId||(kl.length===1?kl[0].id:'')):'',sinifId:kapsam==='sinif'?benim?.id||'':'',ogretmen:'',tarih:bugun(),eTur:'okul',planDisi:false,sunan:'',olurTarihi:'',olurSayisi:'',ek1Tarih:'',ek1Sayi:'',okul:'',makam:kayitlar().find(x=>x.makam)?.makam||'',liste:kayitlar().find(x=>x.liste)?.liste||'ayri',etkinlikler:[C.bosEtkinlik()]};
 k.ogretmen=sorumluAdi(k);return k;
}
const ac=x=>({id:String(x.id),kapsam:x.kapsam==='sinif'?'sinif':'kulup',kulupId:String(x.kulupId||''),sinifId:String(x.sinifId||''),hedef:x.hedef||'',ogretmen:x.ogretmen||'',tarih:x.tarih||'',planDisi:!!x.planDisi,sunan:x.sunan||'',olurTarihi:x.olurTarihi||'',olurSayisi:x.olurSayisi||'',eTur:x.eTur==='dis'?'dis':'okul',ek1Tarih:x.ek1Tarih||'',ek1Sayi:x.ek1Sayi||'',okul:x.okul||'',makam:x.makam||'',liste:x.liste||'ayri',etkinlikler:(x.etkinlikler?.length?x.etkinlikler:[{}]).map(e=>({...C.bosEtkinlik(),...C.temizEtkinlik({...e,id:e.id||C.bosEtkinlik().id})}))});
async function kaydet(){
 const k=S.k,D=global.DeviceData,kol=global.COL?.[T];if(!D?.add||!kol)throw new Error('Kayıt hazır değil; biraz sonra yeniden deneyin.');
 const eksik=C.eksikler(k);if(eksik.length)throw new Error(`Önce şunları doldurun: ${eksik.join(', ')}.`);
 /* Liste kayıt anındaki hâliyle saklanır: üyeler sonradan değişse de verilen dilekçe değişmez. */
 const et=k.etkinlikler.map(e=>({...C.temizEtkinlik(e),ogr:katilanlar(k,e).map(o=>o.id)}));
 const v={tur:'etkinlik',kapsam:k.kapsam,kulupId:k.kulupId,sinifId:k.sinifId,hedef:hedefAdi(k),ogretmen:k.ogretmen,tarih:k.tarih,eTur:k.eTur,ek1Tarih:k.ek1Tarih,ek1Sayi:k.ek1Sayi.trim(),planDisi:k.eTur!=='dis'&&k.planDisi,okul:k.okul.trim(),makam:k.makam.trim(),liste:k.liste,etkinlikler:et,baslik:et.length>1?`${hedefAdi(k)} etkinlikleri`:et[0].ad,yil:B.egitimYili(),...(yonetici()?{sunan:k.sunan||yardimcilar()[0]||'',olurTarihi:k.olurTarihi,olurSayisi:k.olurSayisi.trim()}:{})};
 if(k.id)await D.update(T,kol,k.id,v);
 else{const x=await D.add(T,kol,{...v,olusturanUid:B.user().uid||'',olusturanAd:B.user().adSoyad||B.user().ad||'',eklenmeTarihi:new Date().toISOString()});k.id=String(x?.id||(typeof x==='string'?x:'')||'')}
 k.etkinlikler=et;S.degisti=false;
}

/* ── ekran ── */
const alan=(ad,ic,cls='')=>`<label class="ka-field ${cls}"><span class="ka-field__label">${ad}</span>${ic}</label>`;
const giris=(oz,v,ek='')=>`<input class="ka-input" ${oz} value="${esc(v)}" autocomplete="off" ${ek}>`;
const secim=(oz,l,v,bos='Seçin…')=>`<select class="ka-select" ${oz}>${bos===null?'':`<option value="">${bos}</option>`}${l.map(([d,a])=>`<option value="${esc(d)}"${String(d)===String(v)?' selected':''}>${esc(a)}</option>`).join('')}</select>`;
const dugme=(oz,ad,tur='secondary')=>`<button type="button" class="ka-btn ka-btn--${tur}" ${oz}>${ad}</button>`;
/* Hazır seçenekler + “Başka yaz…”: seçilince altında yazı alanı açılır. */
const secYaz=(ad,anahtar,l,v,ph)=>{const elle=S.elle.has(anahtar)||!!v&&!l.some(x=>x[0]===v);return`${alan(ad,`<select class="ka-select" data-ei-sec="${anahtar}">${l.map(([d,a])=>`<option value="${esc(d)}"${!elle&&d===v?' selected':''}>${esc(a)}</option>`).join('')}<option value="__elle"${elle?' selected':''}>Başka yaz…</option></select>`)}${elle?alan(`${ad} (elle)`,giris(`data-ei-k="${anahtar}"`,v,`placeholder="${ph}"`)):''}`};
const kutu=(oz,v,ad)=>`<label class="ei-kutu"><input type="checkbox" ${oz}${v?' checked':''}><span>${ad}</span></label>`;
function listeHtml(){
 const l=kayitlar();
 return`<article class="ka-card"><div class="ka-card__body ka-stack"><h3>Yeni dilekçe</h3><div class="ei-dugmeler">${dugme('data-ei-yeni="kulup"','Kulüp etkinliği','primary')}${dugme('data-ei-yeni="sinif"','Sınıf etkinliği','primary')}</div></div></article>
 <article class="ka-card"><div class="ka-card__body ka-stack"><h3>${yonetici()?'Verilen dilekçeler':'Dilekçelerim'}</h3>${l.length?`<ul class="ei-kayitlar">${l.map(x=>`<li><button type="button" class="ei-kayit" data-ei-ac="${esc(x.id)}"><b>${esc(x.baslik||'Etkinlik')}</b><small>${esc([hedefAdi(x),x.ogretmen,C.tarih(x.tarih)].filter(Boolean).join(', '))}</small><small class="ei-olur${x.olurSayisi?' is-var':''}">${x.olurSayisi?`Olur: ${esc(C.tarih(x.olurTarihi))}, ${esc(x.olurSayisi)}`:'Olur sayısı girilmedi'}</small></button>${dugme(`data-ei-sil="${esc(x.id)}" aria-label="${esc(x.baslik||'Etkinlik')} dilekçesini sil"`,'Sil','ghost')}</li>`).join('')}</ul>`:'<p class="ka-muted">Henüz etkinlik dilekçesi yok.</p>'}</div></article>`;
}
/* Kategori: temanın e-Okul listesi, üstünde arama kutusu. */
const sade=v=>String(v||'').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i');
const kategoriHtml=(tema,e)=>`<div class="ka-field"><span class="ka-field__label">Etkinlik kategorisi</span>${tema?`<details class="ei-kat" data-ei-kat><summary class="ka-input">${esc(e.kategori||'Seçin…')}</summary><div class="ei-kat__ac"><input class="ka-input" type="search" data-ei-katara placeholder="${tema.kategori.length} kategoride ara" aria-label="Kategori ara" autocomplete="off"><ul>${tema.kategori.map(a=>`<li><button type="button" data-ei-katsec="${esc(a)}" aria-pressed="${a===e.kategori}">${esc(a)}</button></li>`).join('')}</ul><p class="ka-muted" data-ei-katyok hidden>Bu adla kategori yok.</p></div></details>${e.kategori&&!tema.kategori.includes(e.kategori)?`<p class="ei-not">“${esc(e.kategori)}” e-Okul listesinde yok, listeden birini seçin.</p>`:''}`:'<p class="ei-not">Önce temayı seçin.</p>'}</div>`;
/* e-Okul’a giriş özeti */
function ozetIc(){
 const k=S.k,l=C.eokul(k,k.etkinlikler.map(e=>({...e,kulupAdlari:duzenleyenler(k,e),ogrenciler:katilanlar(k,e)}))),say=C.ek1(k).sayi.length;
 return`${say>20?`<p class="ei-not">Onay sayısı ${say} karakter; e-Okul’daki kutu en çok 20 karakter alır.</p>`:''}${l.map((x,i)=>`<section class="ei-ozet">${l.length>1?`<h4>${i+1}. ${esc(x.ad||'Etkinlik')}</h4>`:''}<dl>${x.satirlar.map(([a,v,kop])=>`<div><dt>${a}</dt><dd${v?'':' class="is-bos"'}>${esc(v||'Girilmedi')}</dd>${v&&kop?dugme(`data-ei-kopya="${esc(v)}" aria-label="${esc(a)} kopyala"`,'Kopyala'):''}</div>`).join('')}</dl><details data-ei-dt="oz-${esc(x.id)}"${S.acik.has(`oz-${x.id}`)?' open':''}><summary>Öğrenciler, sınıfa göre: <b>${x.siniflar.reduce((a,s)=>a+s[1].length,0)}</b></summary>${x.siniflar.map(([s,o])=>`<p><b>${esc(s)}</b> (${o.length})</p><ul>${o.map(q=>`<li>${esc([q.no,q.ad].filter(Boolean).join(' '))}</li>`).join('')}</ul>`).join('')}</details></section>`).join('')}`;
}
function ozetYenile(){
 const p=kok();if(!p||!S?.k)return;const o=p.querySelector('[data-ei-ozet]'),x=C.ek1(S.k);if(o)o.innerHTML=ozetIc();
 [['ek1Tarih',x.tarih],['ek1Sayi',x.sayi]].forEach(([a,v])=>{const i=p.querySelector(`[data-ei-k="${a}"]`);if(i&&i!==document.activeElement)i.value=v});
}
function etkinlikHtml(k,e,i,plan){
 const secili=katilanlar(k,e),ids=new Set(secili.map(o=>o.id)),taban=varsayilanOgrenciler(k),ek=S.sinif[e.id]?ogrenciler(v=>String(v.sinifId)===S.sinif[e.id]):[];
 const aday=sirala([...new Map([...taban,...secili,...ek].map(o=>[o.id,o])).values()]),aylar=[...new Set(plan.map(x=>x[0]))],tema=C.temaBul(e.alt||e.tema),coklu=k.etkinlikler.length>1,dis=k.eTur==='dis',kulupSec=dis?[]:tumKulupler().filter(x=>k.kapsam!=='kulup'||x.id!==String(k.kulupId)),kulupSay=duzenleyenler(k,e);
 return`<article class="ka-card" data-ei-e="${esc(e.id)}"><div class="ka-card__body ka-stack"><div class="ei-bas"><h3>${coklu?`${i+1}. etkinlik`:'Etkinlik'}</h3>${coklu?dugme('data-ei-cikar','Çıkar','ghost'):''}</div>
 ${plan.length&&!k.planDisi&&!dis?alan(k.kapsam==='kulup'?'Kulübün yıllık planından seç':'Okulun etkinlik planından seç',`<select class="ka-select" data-ei-plan><option value="">Seçin ya da aşağıya yazın…</option>${aylar.map(a=>`<optgroup label="${esc(a)}">${plan.map((x,n)=>x[0]===a?`<option value="${n}">${esc(x[1])}${x[3]?` (${esc(x[3])})`:''}</option>`:'').join('')}</optgroup>`).join('')}</select>`):''}
 ${alan('Etkinliğin adı',giris('data-ei-a="ad"',e.ad,'placeholder="Örn. Adil Oyun Satranç Turnuvası"'))}
 ${dis?`${alan('Düzenleyen/onaylayan kurum ya da kuruluş',secim('data-ei-a="kurum"',C.KURUMLAR.map(a=>[a,a]),e.kurum))}${alan('Kurum ya da kuruluşun adı',giris('data-ei-a="kurumAdi"',e.kurumAdi,'placeholder="Örn. Kovancılar Belediyesi"'))}`:''}
 <div class="ei-iki">${alan('Başlama tarihi',giris('data-ei-a="tarih"',e.tarih,'type="date"'))}${alan('Bitiş tarihi',giris('data-ei-a="sonTarih"',e.sonTarih||e.tarih,`type="date" min="${esc(e.tarih)}"`))}</div>
 <div class="ei-iki">${alan('Başlangıç saati',giris('data-ei-a="bas"',e.bas,'type="time"'))}${alan('Bitiş saati',giris('data-ei-a="bit"',e.bit,'type="time"'))}</div>
 ${alan('Yer',giris('data-ei-a="yer"',e.yer,'list="ei-yerler" placeholder="Örn. Çok amaçlı salon"'))}
 ${dis?'':`${kutu('data-ei-a="disarida"',e.disarida,'Okul dışında yapılacak')}${e.disarida?'<p class="ei-not">Okul dışı etkinlikte veli izni alın. İlçe dışına çıkılacaksa okul en az üç gün önce yazıyla bilgi verir; il dışı için mülki idare amirinin izni gerekir.</p>':''}`}
 <div class="ei-iki">${alan('Etkinlik teması',secim('data-ei-a="tema"',C.TEMALAR.map(t=>[t.kod,t.ad]),tema?.kod||''))}${kategoriHtml(tema,e)}</div>${tema?`${alan('Alt hedef',secim('data-ei-a="alt"',tema.alt.map((m,n)=>[`${tema.kod}.${n+1}`,`${tema.kod}.${n+1} - ${m}`]),e.alt))}${e.alt?`<p class="ei-not" data-ei-altmetin>${esc(C.altMetin(e.alt))}</p>`:''}`:''}
 ${kulupSec.length?`<details class="ei-ogr" data-ei-dt="kl-${esc(e.id)}"${S.acik.has(`kl-${e.id}`)?' open':''}><summary>${k.kapsam==='kulup'?'Birlikte düzenleyen başka kulüp':'Düzenleyen kulüpler'}: <b data-ei-klsay>${kulupSay.length-(k.kapsam==='kulup'&&k.kulupId?1:0)||'yok'}</b></summary><ul class="ei-liste">${kulupSec.map(x=>`<li>${kutu(`data-ei-kl="${esc(x.id)}"`,e.kulupler.includes(x.id),esc(x.ad))}</li>`).join('')}</ul></details>`:''}
 <details class="ei-ogr" data-ei-dt="${esc(e.id)}"${S.acik.has(e.id)?' open':''}><summary>Katılacak öğrenciler: <b data-ei-say>${secili.length}</b></summary><div class="ka-stack">
 <div class="ei-dugmeler">${dugme('data-ei-hepsi="1"','Tümünü seç')}${dugme('data-ei-hepsi=""','Hiçbirini seçme')}</div>
 ${alan('Başka sınıftan öğrenci ekle',secim('data-ei-sinif',siniflar().map(c=>[c.id,c.ad]),S.sinif[e.id]||'','Sınıf seçin…'))}
 ${aday.length?`<ul class="ei-liste">${aday.map(o=>`<li><label class="ei-kutu"><input type="checkbox" data-ei-o="${esc(o.id)}"${ids.has(o.id)?' checked':''}><span>${esc(o.ad)}<small>${esc([o.sinif,o.no].filter(Boolean).join(', '))}</small></span></label></li>`).join('')}</ul>`:`<p class="ka-muted">${k.kapsam==='kulup'?'Kulübe kayıtlı öğrenci yok. Üyeleri Sosyal Kulüpler sayfasından ekleyin ya da yukarıdan sınıf seçin.':'Önce sınıfı seçin.'}</p>`}</div></details>
 </div></article>`;
}
function formHtml(){
 const k=S.k,kl=k.kapsam==='kulup',plan=planOnerileri(k),y=yonetici(),dan=kl?K.kulupOgretmenIdleri(kulupBul(k.kulupId)).map(ogretmenAdi).filter(Boolean):[],kisi=y?[...new Set([...dan,...ogretmenler(),k.ogretmen].filter(Boolean))]:[...new Set([k.ogretmen,...dan].filter(Boolean))];
 return`${dugme('data-ei-liste','‹ Dilekçelere dön','ghost')}
 <article class="ka-card"><div class="ka-card__body ka-stack"><h3>${kl?'Kulüp etkinliği':'Sınıf etkinliği'}</h3>
 ${alan('Etkinlik türü',secim('data-ei-k="eTur"',C.TURLER,k.eTur,null))}${k.eTur==='dis'?'<p class="ei-not">Başka bir kurumun düzenlediği, öğrencilerin kendi başına katıldığı etkinlikler içindir. Dilekçe ve olur bu türe göre yazılır.</p>':''}
 ${kl?alan('Kulüp',secim('data-ei-k="kulupId"',kulupler().map(x=>[x.id,kulupAdi(x)]),k.kulupId)):alan('Sınıf',secim('data-ei-k="sinifId"',siniflar().map(c=>[c.id,c.ad]),k.sinifId))}
 <div class="ei-iki">${alan(kl?'Danışman öğretmen':'Sorumlu öğretmen',secim('data-ei-k="ogretmen"',kisi.map(a=>[a,a]),k.ogretmen))}${alan('Dilekçe tarihi',giris('data-ei-k="tarih"',k.tarih,'type="date"'))}</div>
 <div class="ei-iki">${secYaz('Okul adı','okul',[['',`${kl?'Kulübe':'Sınıfa'} göre: ${B.okulAdi(duzey(k))||'okul adı girilmemiş'}`],...okullar().map(a=>[a,a])],k.okul,'Örn. Koruk Ortaokulu')}${y?secYaz('Kaymakamlık ya da valilik','makam',[...(makamlar().length?makamlar().map((a,i)=>[i?a:'',a]):[['','Okul bilgilerinde il ve ilçe yok']]),['-','Yazılmasın']],k.makam===makamlar()[0]?'':k.makam,'Örn. KOVANCILAR KAYMAKAMLIĞI'):''}</div>
 ${k.eTur==='dis'?'':kutu('data-ei-k="planDisi"',k.planDisi,'Bu etkinlik yıllık çalışma planında yok')}</div></article>
 ${k.etkinlikler.map((e,i)=>etkinlikHtml(k,e,i,plan)).join('')}
 ${dugme('data-ei-ekle','Aynı dilekçeye etkinlik ekle')}
 <article class="ka-card"><div class="ka-card__body ka-stack"><h3>Belgeler</h3>${y?alan('Oluru sunan müdür yardımcısı',secim('data-ei-k="sunan"',[...new Set([...yardimcilar(),k.sunan].filter(Boolean))].map(a=>[a,a]),k.sunan||yardimcilar()[0]||'')):''}
 ${alan('Öğrenci listesi',secim('data-ei-k="liste"',C.LISTE.filter(([d])=>d!=='tek'||k.etkinlikler.length>1).map(([d,a])=>[d,d==='ayri'&&k.etkinlikler.length<2?'Ayrı sayfada':a]),k.etkinlikler.length<2&&k.liste==='tek'?'ayri':k.liste,null))}
 <div class="ei-dugmeler">${dugme('data-ei-belge="dilekce"','Dilekçe','primary')}${y?dugme('data-ei-belge="olur"','Olur yazısı','primary'):''}${dugme('data-ei-kaydet','Yalnız kaydet')}</div><p class="ka-muted">Önizlemeden yazdırabilir ya da Word olarak alabilirsiniz.</p></div></article>
 ${y||k.olurSayisi?`<article class="ka-card"><div class="ka-card__body ka-stack"><h3>Olurun tarihi ve sayısı</h3>${y?`<div class="ei-iki">${alan('Olur tarihi',giris('data-ei-k="olurTarihi"',k.olurTarihi,'type="date"'))}${alan('Olur sayısı',giris('data-ei-k="olurSayisi"',k.olurSayisi,'placeholder="EBYS’nin verdiği sayı"'))}</div><p class="ka-muted">Kaydedince öğretmen kendi sayfasında görür ve e-Okul’a işler. e-Okul’daki sayı kutusu en çok 20 karakter alır.</p>`:`<p class="ei-sonuc"><b>${esc(C.tarih(k.olurTarihi))}</b> <b>${esc(k.olurSayisi)}</b></p><p class="ka-muted">Bu tarih ve sayıyı e-Okul Sosyal Etkinlik Modülünde onay alanlarına yazın.</p>`}</div></article>`:''}
 <article class="ka-card"><div class="ka-card__body ka-stack"><h3>e-Okul’a giriş özeti</h3><p class="ka-muted">Alanlar e-Okul’daki Sosyal Etkinlik Tanımlama ekranının sırasındadır.</p>
 <div class="ei-iki">${alan('Ek-1 onay tarihi',giris('data-ei-k="ek1Tarih"',C.ek1(k).tarih,'type="date"'))}${alan('Ek-1 onay sayısı',giris('data-ei-k="ek1Sayi"',C.ek1(k).sayi,'placeholder="Olur sayısından gelir"'))}</div>
 <div class="ka-stack" data-ei-ozet>${ozetIc()}</div></div></article>`;
}
function ciz(zorla=false){
 const p=kok();if(!p||!S)return;
 const a=document.activeElement;if(!zorla&&S.k&&a&&p.contains(a)&&/^(INPUT|SELECT)$/.test(a.tagName))return;
 const y=global.scrollY;p.querySelector('[data-ei-govde]').innerHTML=S.k?formHtml():listeHtml();global.scrollTo?.(0,y);
}
/* ── belgeler ── */
function baglam(){
 const k=S.k;
 return{okul:okulu(k),yer:makami(k),mudur:B.okulMuduru(),yil:B.egitimYili(),ogretmen:k.ogretmen,sunan:k.sunan||yardimcilar()[0]||'',[k.kapsam==='kulup'?'kulup':'sinif']:hedefAdi(k),etkinlikler:k.etkinlikler.map(e=>({...e,kulupAdlari:duzenleyenler(k,e),ogrenciler:katilanlar(k,e)}))};
}
async function belge(tur){
 await kaydet();
 const yukle=s=>global.AppLoader?.loadScript?.(s);
 if(!global.ReportEngine?.printReport)await yukle('js/modules/report-engine.js?v=19');
 if(!global.OgretmenDosyasiCore)await yukle('js/modules/ogretmen-dosyasi-core.js?v=5');
 if(!global.WordOnizleme)await yukle('js/modules/word-onizleme.js?v=1');
 const b=baglam(),ad=`${tur==='olur'?'Etkinlik Oluru':'Etkinlik Dilekçesi'} - ${S.k.etkinlikler.length>1?hedefAdi(S.k):S.k.etkinlikler[0].ad}`,html=C[tur](S.k,b);
 const word=async({html:h})=>{const r=await global.fetch('./assets/kulup/sablon/tutanak.docx');if(!r.ok)throw new Error('Word şablonu alınamadı.');const blob=await global.WordOnizleme.htmlDocx(h,await r.arrayBuffer());await global.OgretmenDosyasiCore.dosyaKaydet(blob,`${global.ReportEngine.fileName(ad)}.docx`);toast('Word dosyası indirildi.')};
 return global.ReportEngine.printReport(ad,html,{fileName:ad,yon:'dikey',akis:true,kenarBosluk:20,logoGoster:false,tarihGoster:false,baslikGoster:false,okulAdi:' ',ozellestirilebilir:false,sablon:false,word});
}
const hata=e=>{console.error('[Etkinlik izni]',e);toast(e?.message||'İşlem tamamlanamadı.')};
/* ── olaylar ── */
const etkinlikOf=x=>S.k.etkinlikler.find(e=>e.id===x.closest('[data-ei-e]')?.dataset.eiE);
function hedefDegisti(){S.k.ogretmen=sorumluAdi(S.k);S.k.etkinlikler.forEach(e=>{e.ogr=null})}
function baglan(p){
 p.addEventListener('click',e=>{
  const x=e.target.closest('button');if(!x)return;const d=x.dataset;
  if(d.eiYeni){S.elle.clear();S.k=yeni(d.eiYeni);ciz(true);global.scrollTo?.(0,0)}
  else if(d.eiAc){const r=kayitlar().find(q=>String(q.id)===d.eiAc);if(r){S.elle.clear();S.k=ac(r);S.degisti=false;ciz(true);global.scrollTo?.(0,0)}}
  else if(d.eiSil){const r=kayitlar().find(q=>String(q.id)===d.eiSil);if(r&&global.confirm(`“${r.baslik||'Etkinlik'}” dilekçesi silinsin mi?`))Promise.resolve(global.DeviceData.remove(T,global.COL[T],r.id)).then(()=>{toast('Dilekçe silindi.');ciz(true)}).catch(hata)}
  else if('eiListe' in d){if(S.degisti&&!global.confirm('Kaydedilmemiş değişiklikler silinsin mi?'))return;S.k=null;S.degisti=false;ciz(true)}
  else if('eiEkle' in d){const son=S.k.etkinlikler[S.k.etkinlikler.length-1];S.k.etkinlikler.push({...C.bosEtkinlik(),yer:son.yer,bas:son.bas,bit:son.bit});S.degisti=true;ciz(true)}
  else if('eiCikar' in d){const q=etkinlikOf(x);S.k.etkinlikler=S.k.etkinlikler.filter(z=>z!==q);S.degisti=true;ciz(true)}
  else if('eiHepsi' in d){const q=etkinlikOf(x);q.ogr=d.eiHepsi?[...x.closest('[data-ei-e]').querySelectorAll('[data-ei-o]')].map(i=>i.dataset.eiO):[];S.degisti=true;ciz(true)}
  else if('eiKopya' in d)Promise.resolve().then(()=>navigator.clipboard.writeText(d.eiKopya)).then(()=>toast('Kopyalandı.')).catch(()=>toast('Kopyalanamadı; yazıyı basılı tutarak seçin.'));
  else if('eiKatsec' in d){etkinlikOf(x).kategori=d.eiKatsec;S.degisti=true;ciz(true)}
  else if('eiKaydet' in d)kaydet().then(()=>{toast('Dilekçe kaydedildi.');ciz(true)}).catch(hata);
  else if(d.eiBelge){x.disabled=true;belge(d.eiBelge).then(()=>ciz(true)).catch(hata).finally(()=>{x.disabled=false})}
 });
 p.addEventListener('input',e=>{
  if(!('eiKatara' in e.target.dataset))return;const q=sade(e.target.value.trim()),kap=e.target.closest('[data-ei-kat]');let n=0;
  kap.querySelectorAll('li').forEach(li=>{li.hidden=!sade(li.textContent).includes(q);if(!li.hidden)n++});kap.querySelector('[data-ei-katyok]').hidden=n>0;
 });
 p.addEventListener('change',e=>{
  const x=e.target,d=x.dataset;if(!S.k||'eiKatara' in d)return;const q=etkinlikOf(x);S.degisti=true;
  if(d.eiSec){const a=d.eiSec;if(x.value==='__elle'){S.elle.add(a);S.k[a]=a==='okul'?okulu(S.k):makami(S.k)}else{S.elle.delete(a);S.k[a]=x.value}ciz(true)}
  else if(/^ek1/.test(d.eiK||'')){const o=d.eiK==='ek1Tarih'?S.k.olurTarihi:S.k.olurSayisi;S.k[d.eiK]=x.value.trim()===o?'':x.value.trim()}
  else if(d.eiK){S.k[d.eiK]=x.type==='checkbox'?x.checked:x.value;if(/^(kulupId|sinifId)$/.test(d.eiK))hedefDegisti();if(/^(kulupId|sinifId|planDisi|eTur)$/.test(d.eiK))ciz(true)}
  else if(d.eiPlan!==undefined&&x.value){const o=planOnerileri(S.k)[Number(x.value)];if(o){q.ad=o[1];if(o[2]){q.alt=o[2];q.tema=o[2].split('.')[0];if(!C.temaBul(q.tema).kategori.includes(q.kategori))q.kategori=''}ciz(true)}}
  else if(d.eiA&&q){q[d.eiA]=x.type==='checkbox'?x.checked:x.value.trim();if(d.eiA==='tema'){q.alt='';if(!C.temaBul(q.tema)?.kategori.includes(q.kategori))q.kategori=''}if(q.sonTarih===q.tarih)q.sonTarih='';if(d.eiA==='tarih'){const b=x.closest('[data-ei-e]').querySelector('[data-ei-a="sonTarih"]');b.min=q.tarih;if(!q.sonTarih||q.sonTarih<q.tarih){q.sonTarih='';b.value=q.tarih}}if(/^(tema|alt|disarida)$/.test(d.eiA))ciz(true)}
  else if(d.eiKl){q.kulupler=x.checked?[...new Set([...q.kulupler,d.eiKl])]:q.kulupler.filter(i=>i!==d.eiKl);x.closest('[data-ei-e]').querySelector('[data-ei-klsay]').textContent=q.kulupler.length||'yok'}
  else if('eiSinif' in d){S.sinif[q.id]=x.value;ciz(true)}
  else if(d.eiO){const s=new Set(katilanlar(S.k,q).map(o=>o.id));x.checked?s.add(d.eiO):s.delete(d.eiO);q.ogr=[...s];x.closest('[data-ei-e]').querySelector('[data-ei-say]').textContent=s.size}
  ozetYenile();
 });
 p.addEventListener('toggle',e=>{const id=e.target.dataset?.eiDt;if(id)e.target.open?S.acik.add(id):S.acik.delete(id)},true);
}
function temizle(){unsubs.forEach(f=>{try{f()}catch(_){}});unsubs=[]}
/* kulupId: Sosyal Kulüpler sayfasından gelindiğinde o kulüp için yeni dilekçe açılır. */
function open({kulupId=''}={}){
 temizle();const r=document.getElementById('v2ModuleRoot');if(!r)return false;
 S={k:null,elle:new Set(),degisti:false,acik:new Set(),sinif:{}};
 r.innerHTML=`<section class="ei-page" data-ei-page><header><h2>Etkinlik Dilekçesi ve Oluru</h2><p class="ka-muted">${yonetici()?'Öğretmenin dilekçesinden olur yazısını hazırlayın, tarih ve sayısını girin.':'Kulüp ya da sınıf etkinliğiniz için izin dilekçesini öğrenci listesiyle hazırlayın.'}</p></header><div class="ei-govde" data-ei-govde></div><datalist id="ei-yerler">${C.YERLER.map(y=>`<option value="${esc(y)}">`).join('')}</datalist></section>`;
 baglan(kok());
 const tipler=['sosyalKulupler',T,...(yonetici()?['idariBilgiler']:[])],yenile=()=>{if(!kok())return temizle();if(S.k&&!S.degisti&&!S.k.id&&!S.k.ogretmen)S.k.ogretmen=sorumluAdi(S.k);ciz()};
 if(kulupId)S.k=yeni('kulup',kulupId);
 B.abonelik(tipler).forEach(y=>{const u=global.AppStore?.subscribe?.(y,yenile);if(u)unsubs.push(u)});
 ciz(true);
 B.hazirla(tipler).then(async()=>{yenile();if(navigator.onLine)try{await global.SyncEngine?.pull?.([T],{force:true})}catch(e){console.warn('[Etkinlik izni/çekme]',e?.message||e)}yenile()}).catch(hata);
 onerileriYukle().then(yenile);
 return true;
}
global.EtkinlikIzniModule={open,ciz,belge,get durum(){return S}};
})(window);
