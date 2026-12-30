/* Koruk Asistan — Maaş Değişikliği Bildirim Formu
 * Personel sayıları kayıtlardan hesaplanır (A bölümü), elle yazılan sayı kayıtların yerine geçer. Başlıklar ve onay bilgileri düzenlenebilir.
 * Form ay ay hesabın kendi tercih belgesinde saklanır (KaPrefs → oy_kullaniciTercihleri/{uid}; yalnız o kullanıcı ve yönetici okur). TC saklanmaz, her seferinde kişi kaydından okunur.
 * Kaynak: AppStore; çıktı: ReportEngine (önizlemede bütün metinler düzenlenebilir); görünüm: design-system.
 */
(function(global){
'use strict';
if(global.PayrollChangeModule)return;
const MONTHS=['OCAK','ŞUBAT','MART','NİSAN','MAYIS','HAZİRAN','TEMMUZ','AĞUSTOS','EYLÜL','EKİM','KASIM','ARALIK'];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rows=t=>{const v=global.AppStore?.data?.(t);return Array.isArray(v)?v:[]};
let state=null,openSection='',metin={},sahip='',dinleme=null,yazma=0;
function roster(){
 const teachers=rows('ogretmenler').filter(o=>o.aktif!==false).map(o=>({id:'o_'+o.id,tur:'ogretmen',tc:String(o.tcKimlikNo||o.tcNo||o.tc||'').trim(),ad:`${o.ad||''} ${o.soyad||''}`.trim()||o.adSoyad||'',gorev:o.unvan||o.brans||'Öğretmen'}));
 const staff=rows('personel').filter(p=>p.aktif!==false).map(p=>({id:'p_'+p.id,tur:'personel',tc:p.tc||p.tcNo||'',ad:p.adSoyad||`${p.ad||''} ${p.soyad||''}`.trim(),gorev:p.gorev||p.unvan||'Personel'}));
 return [...teachers,...staff].filter(x=>x.ad).sort((a,b)=>a.ad.localeCompare(b.ad,'tr'));
}
const BOLUMLER=['B','C','D','E','F','G','H'];
function blank(ay,yil){const d=new Date();return{ay:ay||MONTHS[d.getMonth()],yil:yil||d.getFullYear(),personelHaric:false,elle:{},tarih:'',B:[],C:[],D:[],E:[],F:[],G:[],H:[]};}

/* ── saklama: her ay ayrı kayıt; telefon ve bilgisayar aynı formu görür ── */
const iki=n=>String(n).padStart(2,'0'),ayNo=s=>MONTHS.indexOf(s.ay)+1;
const anahtar=(yil,ay)=>`maas_${yil}_${iki(ay)}`,METIN='maasMetin';
const kullanici=()=>global.AKTIF_KULLANICI||global.AppStore?.get?.('session.user')||{};
const yerel=k=>`${k}:${kullanici().uid||'-'}`;
function oku(k){try{const v=JSON.parse(global.KaPrefs?.get?.(yerel(k),'')||'null');return v&&typeof v==='object'?v:null}catch(_){return null}}
function kaydet(k,v){
 const veri=JSON.stringify({...v,t:Date.now()});global.KaPrefs?.set?.(yerel(k),veri);
 bekleyen[k]=veri;clearTimeout(yazma);const uid=kullanici().uid;yazma=setTimeout(()=>{const b=bekleyen;bekleyen={};if(kullanici().uid===uid)global.KaPrefs?.remoteSet?.(b)},900);
}
let bekleyen={};
function formuSakla(){const{ay,yil,...x}=state;BOLUMLER.forEach(b=>{x[b]=x[b].map(({tc,...k})=>k)});kaydet(anahtar(yil,ayNo(state)),x)}
function ayAc(ay,yil){
 state=blank(ay,yil);const k=oku(anahtar(yil,ayNo(state)));if(!k)return state;
 const kisi=new Map(roster().map(x=>[x.id,x]));
 state.personelHaric=!!k.personelHaric;state.elle=k.elle&&typeof k.elle==='object'?{...k.elle}:{};state.tarih=k.tarih||'';
 BOLUMLER.forEach(b=>{state[b]=(Array.isArray(k[b])?k[b]:[]).map(x=>({...x,tc:kisi.get(x.kaynakId)?.tc||''}))});return state;
}
function dinle(){
 const uid=kullanici().uid||'';if(sahip===uid&&dinleme)return;
 try{dinleme?.()}catch(_){}dinleme=null;sahip=uid;metin=oku(METIN)||{};
 dinleme=global.KaPrefs?.remoteListen?.(v=>{
  let bu=false;
  Object.entries(v||{}).forEach(([k,veri])=>{
   if(typeof veri!=='string'||!(k===METIN||/^maas_\d{4}_\d{2}$/.test(k))||bekleyen[k])return;
   let y;try{y=JSON.parse(veri)}catch(_){return}
   if(!y||(oku(k)?.t||0)>=(y.t||0))return;
   global.KaPrefs.set(yerel(k),veri);if(k===METIN)metin=y;if(k===METIN||(state&&k===anahtar(state.yil,ayNo(state))))bu=true;
  });
  const kok=document.querySelector?.('[data-payroll-v2]')?.parentElement;
  if(bu&&state&&kok&&!kok.contains(document.activeElement)){ayAc(state.ay,state.yil);render(kok)}
 })||null;
}

/* ── A bölümü: sayılar kayıtlardan ── */
const HESAP=['gecenAyPersonelSayisi','buAyGiren','buAyCikan','aylikSizIzinde'];
const kadro=s=>roster().filter(x=>!s.personelHaric||x.tur==='ogretmen');
const izinBas=x=>String(x.baslangic||x.baslangicTarihi||'').slice(0,10),izinBit=x=>String(x.bitis||x.bitisTarihi||izinBas(x)).slice(0,10);
const ayAralik=s=>{const m=ayNo(s);return{bas:`${s.yil}-${iki(m)}-01`,bit:`${s.yil}-${iki(m)}-${iki(new Date(s.yil,m,0).getDate())}`}};
/* Seçilen aya denk gelen izinler: [{kisi, x}] */
function ayIzinleri(s,uyar){const a=ayAralik(s),k=new Map(kadro(s).map(x=>[x.id,x]));return[...rows('ogretmenIzinleri').map(x=>({kisi:k.get('o_'+x.ogretmenId),x})),...rows('personelIzinler').map(x=>({kisi:k.get('p_'+x.personelId),x}))].filter(({kisi,x})=>kisi&&izinBas(x)&&izinBas(x)<=a.bit&&izinBit(x)>=a.bas&&uyar.test(`${x.tur||''} ${x.izinTuru||''}`.toLocaleLowerCase('tr')))}
const sayiVar=v=>v!==''&&v!=null&&Number.isFinite(Number(v));
function sayilar(s=ensure()){
 const l=kadro(s),icinde=new Set(l.map(x=>x.id)),say=b=>s[b].filter(x=>!s.personelHaric||x.kaynakTuru==='ogretmen').length;
 const izinli=[...new Map(ayIzinleri(s,/ücretsiz|aylıksız/).filter(z=>!s.B.some(x=>x.kaynakId===z.kisi.id)).map(z=>[z.kisi.id,z.kisi.ad])).values()];
 const giren=say('C'),cikan=say('B'),onceki=oncekiAy(s);
 /* Geçen ayın formu varsa onun ay sonu sayısı; yoksa bugünkü kadrodan bu ay gelenler çıkarılır, kaydı silinmiş ayrılanlar eklenir. */
 const ayrilanKayitsiz=s.B.filter(x=>(!s.personelHaric||x.kaynakTuru==='ogretmen')&&!icinde.has(x.kaynakId)).length,girenKayitli=s.C.filter(x=>icinde.has(x.kaynakId)).length;
 const hesap={gecenAyPersonelSayisi:onceki??Math.max(0,l.length-girenKayitli+ayrilanKayitsiz),buAyGiren:giren,buAyCikan:cikan,aylikSizIzinde:izinli.length};
 const son={};HESAP.forEach(k=>{son[k]=sayiVar(s.elle[k])?Number(s.elle[k]):hesap[k]});
 const ogretmen=l.filter(x=>x.tur==='ogretmen').length,personel=l.length-ogretmen;
 return{...son,odeme:son.gecenAyPersonelSayisi+son.buAyGiren-son.buAyCikan-son.aylikSizIzinde,hesap,
  kaynak:{gecenAyPersonelSayisi:onceki!=null?'Geçen ayın formundan':`Kayıtlardan: ${ogretmen} öğretmen${personel?`, ${personel} personel`:''}`,buAyGiren:giren?'C bölümüne eklediklerinizden':'C bölümüne kişi ekleyince artar',buAyCikan:cikan?'B bölümüne eklediklerinizden':'B bölümüne kişi ekleyince artar',aylikSizIzinde:izinli.length?izinli.join(', '):'İzin kayıtlarında ücretsiz izinli yok'}};
}
let derinlik=0;
function oncekiAy(s){
 if(derinlik>0)return null;const m=ayNo(s),yil=m===1?s.yil-1:s.yil,ay=m===1?12:m-1,k=oku(anahtar(yil,ay));if(!k)return null;
 const o={...blank(MONTHS[ay-1],yil),personelHaric:!!k.personelHaric,elle:k.elle||{}};BOLUMLER.forEach(b=>{o[b]=Array.isArray(k[b])?k[b]:[]});
 if(o.personelHaric!==s.personelHaric||!sayiVar(o.elle.gecenAyPersonelSayisi))return null;
 derinlik++;try{const x=sayilar(o);return x.gecenAyPersonelSayisi+x.buAyGiren-x.buAyCikan}finally{derinlik--}
}

/* ── metinler: varsayılanı değiştiren her alan hesapta saklanır ── */
const M=(k,varsayilan)=>String(metin[k]??'').trim()||varsayilan;
const SECTION_META=Object.freeze({
 B:{title:'B) Ayrılan Personel',rapor:'AYRILAN PERSONELİN',not:'Bu ay içinde kurumdan ayrılan personel',empty:'Ayrılan personel eklenmedi.',fields:[{key:'tarih',label:'Ayrılış Tarihi',type:'date'},{key:'neden',label:'Ayrılma Nedeni'}]},
 C:{title:'C) Başlayan Personel',rapor:'BAŞLAYAN PERSONELİN',not:'Bu ay içinde kurumda göreve başlayan personel',empty:'Başlayan personel eklenmedi.',fields:[{key:'tarih',label:'Başlama Tarihi',type:'date'},{key:'neden',label:'Başlama Nedeni'}]},
 D:{title:'D) Terfi İşlemleri',rapor:'TERFİ EDECEK PERSONELİN',not:'Bu ay içinde terfi edecek, derece ve kademe terfi işlemi yapılacak personel',empty:'Terfi işlemi için öğretmen veya personel eklenmedi.',fields:[{key:'eskiDerece',label:'Eski Derece',type:'number'},{key:'eskiKademe',label:'Eski Kademe',type:'number'},{key:'yeniDerece',label:'Yeni Derece',type:'number'},{key:'yeniKademe',label:'Yeni Kademe',type:'number'},{key:'terfiTarihi',label:'Terfi Tarihi',type:'date'}]},
 E:{title:'E) Maaş Değişikliği',rapor:'MAAŞ DEĞİŞİKLİĞİ YAPILACAK PERSONELİN',not:'Aile/çocuk yardımı, banka, kariyer basamağı, uzmanlık ve vergi matrahı değişiklikleri vb.',empty:'Maaş değişikliği kaydı eklenmedi.',fields:[{key:'onceki',label:'Önceki Durum'},{key:'yeni',label:'Yeni Durum'}]},
 F:{title:'F) Kesintiler',rapor:'KESİNTİLER',not:'İcra, nafaka, ceza, borç gibi yasal kesintiler vb.',empty:'Kesinti kaydı eklenmedi.',fields:[{key:'neden',label:'Kesinti Nedeni'},{key:'hesapNo',label:'Ödeneceği Yer / Hesap No'},{key:'oran',label:'Oran / Miktar'}]},
 G:{title:'G) Raporlu Gün',rapor:'RAPORLU GÜN',not:'7 günü geçen ve daha önce kesintisi yapılmamış istirahat raporlu gün sayısı toplamı',empty:'Raporlu gün kaydı eklenmedi.',fields:[{key:'baslama',label:'Başlama Tarihi',type:'date'},{key:'bitis',label:'Bitiş Tarihi',type:'date'},{key:'gunSayisi',label:'Kesinti Gün Sayısı',type:'number'}]},
 H:{title:'H) Sendika Değişikliği',rapor:'SENDİKA BİLGİ DEĞİŞİKLİĞİ',not:'Sendikadan ayrılan veya yeni sendikaya üye olan personel',empty:'Sendika değişikliği kaydı eklenmedi.',fields:[{key:'ayrilanSendika',label:'Ayrıldığı Sendika'},{key:'ayrilmaTarihi',label:'Ayrılma Tarihi',type:'date'},{key:'girilenSendika',label:'Girdiği Sendika'},{key:'girmeTarihi',label:'Giriş Tarihi',type:'date'},{key:'uyelikNo',label:'Üyelik No'}]}
});
function canView(){return global.PermissionService?.can?.('documents.view','preview')!==false}
function canEdit(){return global.PermissionService?.can?.('documents.edit','edit')!==false}
function ensure(){if(!state)state=blank();return state}
function kapali(){return canEdit()?'':'disabled'}
function field(label,html){return `<label class="ka-field"><span class="ka-field__label">${esc(label)}</span>${html}</label>`}
function input(path,value,type='text',placeholder=''){return `<input type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" data-payroll-field="${esc(path)}" ${canEdit()?'':'disabled'}>`}
function personOptions(section){const used=new Set((ensure()[section]||[]).map(x=>x.kaynakId)),list=roster().filter(x=>!used.has(x.id)),teachers=list.filter(x=>x.tur==='ogretmen'),staff=list.filter(x=>x.tur==='personel'),options=items=>items.map(x=>`<option value="${esc(x.id)}">${esc(x.ad)} · ${esc(x.gorev)}</option>`).join('');return `<option value="">— Öğretmen veya personel seç —</option>${teachers.length?`<optgroup label="Öğretmenler">${options(teachers)}</optgroup>`:''}${staff.length?`<optgroup label="Diğer Personel">${options(staff)}</optgroup>`:''}`}
function initials(name){return String(name||'P').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toLocaleUpperCase('tr')||'P'}
function newEntry(section,r){const defaults={B:{tarih:'',neden:''},C:{tarih:'',neden:''},D:{eskiDerece:'',eskiKademe:'',yeniDerece:'',yeniKademe:'',terfiTarihi:''},E:{onceki:'',yeni:''},F:{neden:'',hesapNo:'',oran:''},G:{baslama:'',bitis:'',gunSayisi:''},H:{ayrilanSendika:'',ayrilmaTarihi:'',girilenSendika:'',girmeTarihi:'',uyelikNo:''}};return{kaynakId:r.id,kaynakTuru:r.tur,tc:r.tc,ad:r.ad,gorev:r.gorev,...defaults[section]}}
function personCard(section,i,x,fields){return `<article class="ka-payroll-person-card"><header><span class="ka-payroll-avatar">${esc(initials(x.ad))}</span><div><strong>${esc(x.ad)}</strong><small>${esc(x.gorev||'Personel')} · ${x.kaynakTuru==='ogretmen'?'Öğretmen':'Personel'} · TC: ${esc(x.tc?`••••••${String(x.tc).slice(-4)}`:'—')}</small></div><button type="button" data-payroll-remove="${section}:${i}" aria-label="${esc(x.ad)} kaydını kaldır" ${canEdit()?'':'disabled'}>⌫</button></header><div class="ka-payroll-person-fields">${fields.map(f=>field(f.label,input(`${section}.${i}.${f.key}`,x[f.key],f.type||'text',f.placeholder||''))).join('')}</div></article>`}
/* ── kayıtlardan öneriler: terfi zamanı gelenler (TerfiCore) ve bu ay raporlu olanlar ── */
function oneriler(section){
 const s=ensure(),var_=new Set(s[section].map(x=>x.kaynakId)),a=ayAralik(s),out=[];
 if(section==='D'&&global.TerfiCore)rows('ogretmenler').filter(o=>o.aktif!==false).forEach(o=>{const r=global.TerfiCore.sonraki(o);if(r.durum==='var'&&r.tarih>=a.bas&&r.tarih<=a.bit&&!var_.has('o_'+o.id))out.push({id:'o_'+o.id,alt:`${trDate(r.tarih)}: ${global.TerfiCore.etiket(r)}`,deger:{eskiDerece:r.mevcut.derece,eskiKademe:r.mevcut.kademe,yeniDerece:r.sonra.derece,yeniKademe:r.sonra.kademe,terfiTarihi:r.tarih}})});
 if(section==='G'){const g=new Map();ayIzinleri(s,/rapor|hastal|sağlık|istirahat/).filter(z=>!var_.has(z.kisi.id)&&!/refakat/i.test(z.x.tur||'')).sort((x,y)=>izinBas(x.x).localeCompare(izinBas(y.x))).forEach(z=>{if(!g.has(z.kisi.id))g.set(z.kisi.id,z.x)});g.forEach((x,id)=>out.push({id,alt:`${trDate(izinBas(x))} – ${trDate(izinBit(x))} raporlu`,deger:{baslama:izinBas(x),bitis:izinBit(x)}}))}
 const k=new Map(roster().map(x=>[x.id,x]));return out.map(o=>({...o,kisi:k.get(o.id)})).filter(o=>o.kisi);
}
const metinAlan=(ad,k,varsayilan)=>field(ad,`<input type="text" value="${esc(M(k,varsayilan))}" data-payroll-metin="${esc(k)}" data-varsayilan="${esc(varsayilan)}" ${kapali()}>`);
function bas(kod,ad,sayi,open){return `<button class="ka-payroll-section-head" type="button" data-payroll-section-toggle="${kod}" aria-expanded="${open}"><span>${esc(ad)}</span>${sayi===''?'<b hidden></b>':`<b>${sayi}</b>`}<i aria-hidden="true">${open?'⌃':'⌄'}</i></button>`}
function sectionCard(section){
 const meta=SECTION_META[section],list=ensure()[section],open=openSection===section,on=oneriler(section);
 return `<article class="ka-payroll-section ${open?'is-open':''}">${bas(section,meta.title,list.length,open)}${!open&&on.length?`<button type="button" class="ka-payroll-ipucu" data-payroll-section-toggle="${section}">${on.length===1?`${esc(on[0].kisi.ad)} eklenebilir`:`Kayıtlardan ${on.length} kişi eklenebilir`}</button>`:''}${open?`<div class="ka-payroll-section-body">${on.length?`<div class="ka-payroll-oneri"><strong>Kayıtlara göre eklenebilir</strong>${on.map(o=>`<div><span><b>${esc(o.kisi.ad)}</b><small>${esc(o.alt)}</small></span><button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-payroll-oneri="${section}:${esc(o.id)}" ${kapali()}>Ekle</button></div>`).join('')}</div>`:''}<div class="ka-payroll-picker"><label class="ka-field"><span class="ka-field__label">Öğretmen / Personel Seç</span><select data-payroll-picker="${section}" ${kapali()}>${personOptions(section)}</select></label><button class="ka-btn" type="button" data-payroll-add-person="${section}" ${kapali()}>Ekle</button></div>${list.length?`<div class="ka-payroll-person-list">${list.map((x,i)=>personCard(section,i,x,meta.fields)).join('')}</div>`:`<div class="ka-payroll-empty">${esc(meta.empty)} Boş bölüm çıktıda yer almaz.</div>`}<details class="ka-payroll-baslik"><summary>Çıktıdaki bölüm başlığı</summary><div class="ka-payroll-alanlar">${metinAlan('Bölüm başlığı',`${section}_ad`,meta.rapor)}${metinAlan('Parantez içindeki açıklama',`${section}_not`,meta.not)}</div></details></div>`:''}</article>`}
const okulAdiVarsayilan=()=>String(globalThis.SchoolIdentity?.okulAdi?.()||reportSchool().okulAdi||'KORUK İLK-ORTAOKULU').toLocaleUpperCase('tr');
const BEYAN='Kurumumuzun {dönem} ayına ait personel maaşlarında esas alınacak değişiklik durumu kayıtlarımıza uygun olarak yukarıya çıkarılmış olup istenen belgeler ekte sunulmuştur.';
function baslikKarti(){
 const open=openSection==='metin',s=ensure();
 return `<article class="ka-payroll-section ${open?'is-open':''}">${bas('metin','Başlık ve onay bilgileri','',open)}${open?`<div class="ka-payroll-section-body"><div class="ka-payroll-alanlar">${metinAlan('Form başlığı','baslik','MAAŞ DEĞİŞİKLİĞİ BİLDİRİM FORMU')}${metinAlan('Kurumun adı','kurum',okulAdiVarsayilan())}${metinAlan('A bölümü başlığı','A_ad','MEVCUT PERSONEL SAYISI')}${metinAlan('A bölümü açıklaması','A_not','Bu ay içinde görevde olan')}${field('Beyan metni',`<textarea rows="3" data-payroll-metin="beyan" data-varsayilan="${esc(BEYAN)}" ${kapali()}>${esc(M('beyan',BEYAN))}</textarea>`)}${metinAlan('Onay başlığı','onay','Olur/Kurum Yetkilisinin')}${metinAlan('Yetkilinin adı soyadı','yetkili',principalName())}${metinAlan('Yetkilinin unvanı','unvan','Okul Müdürü')}${field('Belge tarihi',`<input type="date" value="${esc(s.tarih||bugunIso())}" data-payroll-tarih ${kapali()}>`)}</div><p class="ka-payroll-not">{dönem} yazan yere seçtiğiniz ay ve yıl gelir. Yazdıklarınız sonraki aylarda da kullanılır; bir alanı boşaltırsanız eski hâline döner.</p></div>`:''}</article>`;
}
const bugunIso=()=>{const d=new Date();return `${d.getFullYear()}-${iki(d.getMonth()+1)}-${iki(d.getDate())}`};
function sayiSatiri(isaret,ad,k,n){const elle=sayiVar(ensure().elle[k]);return `<div class="ka-payroll-metric"><i aria-hidden="true">${isaret}</i><label for="maas_${k}"><span>${esc(ad)}</span><small>${elle?`Elle yazıldı (kayıtlarda ${n.hesap[k]})`:esc(n.kaynak[k])}</small></label>${elle&&canEdit()?`<button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-payroll-kayit="${k}">Kayıttan al</button>`:''}<input id="maas_${k}" type="number" min="0" inputmode="numeric" value="${n[k]}" data-payroll-sayi="${k}" ${kapali()}></div>`}
function render(root=document.getElementById('v2ModuleRoot')){
 if(!root)return false;
 if(!canView()){root.innerHTML='<div class="ka-empty">Bu formu görüntüleme yetkiniz yok.</div>';global.toast?.('Bu formu görüntüleme yetkiniz yok.');return false}
 const s=ensure(),n=sayilar(s),personelVar=rows('personel').some(p=>p.aktif!==false);
 root.innerHTML=`<section class="ka-payroll-page" data-payroll-v2>
  <header class="ka-payroll-header"><button type="button" data-payroll-back aria-label="Geri">‹</button><div><h2>Maaş Değişikliği</h2><p>${esc(s.ay)} ${esc(s.yil)} · Bildirim Formu</p></div><button type="button" data-payroll-print>Yazdır</button></header>
  <main class="ka-payroll-content">
   <article class="ka-payroll-overview"><div class="ka-payroll-period">${field('Ay',`<select data-payroll-root="ay" ${kapali()}>${MONTHS.map(m=>`<option ${m===s.ay?'selected':''}>${m}</option>`).join('')}</select>`)}${field('Yıl',`<input type="number" inputmode="numeric" value="${s.yil}" data-payroll-root="yil" ${kapali()}>`)}</div>
    <div class="ka-payroll-metrics"><h3>${esc('A) Personel sayısı')}</h3>${sayiSatiri('','Geçen ay','gecenAyPersonelSayisi',n)}${sayiSatiri('+','Bu ay giren','buAyGiren',n)}${sayiSatiri('−','Bu ay çıkan','buAyCikan',n)}${sayiSatiri('−','Aylıksız izinde','aylikSizIzinde',n)}<div class="ka-payroll-total"><span>Ödeme yapılacak personel</span><strong>${n.odeme}</strong></div></div>
    ${personelVar?`<label class="ka-payroll-check"><input type="checkbox" data-payroll-personel ${s.personelHaric?'':'checked'} ${kapali()}><span>Öğretmen dışındaki personeli de say</span></label>`:''}</article>
   <div class="ka-payroll-sections">${baslikKarti()}${Object.keys(SECTION_META).map(sectionCard).join('')}</div>
   <footer class="ka-payroll-actions"><button class="ka-btn ka-btn--secondary" type="button" data-payroll-reset ${kapali()}>Bu ayı temizle</button><button class="ka-btn" type="button" data-payroll-print>Önizle / Yazdır</button></footer>
  </main>
 </section>`;
 bind(root);global.PermissionService?.applyModule?.('documents');return true
}
function setPath(path,value){const p=path.split('.'),sec=p[0],i=Number(p[1]),key=p[2];if(!state?.[sec]?.[i])return;state[sec][i][key]=value;formuSakla()}
function kisiEkle(section,r,deger={}){if(state[section].some(x=>x.kaynakId===r.id))return global.toast?.('Bu kişi bölüme zaten eklendi.');state[section].push({...newEntry(section,r),...deger});openSection=section;formuSakla()}
function bind(root){
 const her=(s,fn)=>root.querySelectorAll(s).forEach(fn),yenile=()=>{formuSakla();render(root)};
 root.querySelector('[data-payroll-back]')?.addEventListener('click',()=>global.DocumentsModule?.mount?.(root));
 her('[data-payroll-root]',el=>el.onchange=()=>{const yil=Number(root.querySelector('[data-payroll-root="yil"]').value)||state.yil,ay=root.querySelector('[data-payroll-root="ay"]').value;ayAc(ay,Math.min(2100,Math.max(2000,yil)));render(root)});
 her('[data-payroll-sayi]',el=>el.onchange=()=>{const k=el.dataset.payrollSayi,v=el.value.trim();if(v===''||Number(v)===sayilar().hesap[k])delete state.elle[k];else state.elle[k]=Math.max(0,Math.round(Number(v)||0));yenile()});
 her('[data-payroll-kayit]',b=>b.onclick=()=>{delete state.elle[b.dataset.payrollKayit];yenile()});
 her('[data-payroll-personel]',el=>el.onchange=()=>{state.personelHaric=!el.checked;yenile()});
 her('[data-payroll-metin]',el=>el.onchange=()=>{const k=el.dataset.payrollMetin,v=el.value.trim();if(!v||v===el.dataset.varsayilan){delete metin[k];el.value=el.dataset.varsayilan}else metin[k]=v;kaydet(METIN,metin)});
 her('[data-payroll-tarih]',el=>el.onchange=()=>{state.tarih=el.value===bugunIso()?'':el.value;formuSakla()});
 her('[data-payroll-field]',el=>el.onchange=()=>setPath(el.dataset.payrollField,el.value));
 her('[data-payroll-section-toggle]',b=>b.onclick=()=>{openSection=openSection===b.dataset.payrollSectionToggle?'':b.dataset.payrollSectionToggle;render(root)});
 her('[data-payroll-add-person]',b=>b.onclick=()=>{const section=b.dataset.payrollAddPerson,select=root.querySelector(`[data-payroll-picker="${section}"]`),r=roster().find(x=>x.id===select?.value);if(!r)return global.toast?.('Öğretmen veya personel seçin.');kisiEkle(section,r);render(root)});
 her('[data-payroll-oneri]',b=>b.onclick=()=>{const v=b.dataset.payrollOneri,section=v[0],o=oneriler(section).find(x=>x.id===v.slice(2));if(o)kisiEkle(section,o.kisi,o.deger);render(root)});
 her('[data-payroll-remove]',b=>b.onclick=()=>{const[s,i]=b.dataset.payrollRemove.split(':');state[s].splice(Number(i),1);yenile()});
 her('[data-payroll-reset]',b=>b.addEventListener('click',()=>{if(!global.confirm?.(`${state.ay} ${state.yil} formundaki kişiler ve elle yazılan sayılar silinsin mi?`))return;state=blank(state.ay,state.yil);openSection='';yenile()}));
 her('[data-payroll-print]',b=>b.addEventListener('click',print));
}
function active(section){return ensure()[section]||[]}
function trDate(v){if(!v)return'';const d=new Date(v+'T00:00:00');return Number.isNaN(d.getTime())?v:d.toLocaleDateString('tr-TR')}
function reportSchool(){return rows('okulBilgileri').find(x=>x.id==='ayarlar')||rows('okulBilgileri')[0]||global.okulBilgileriAyari||{}}
function principalName(school=reportSchool()){const list=rows('ogretmenler'),person=list.find(x=>x.id===school.mudurId)||list.find(x=>String(x.unvan||'').trim().toLocaleLowerCase('tr')==='müdür');return person?`${person.ad||''} ${person.soyad||''}`.trim()||person.adSoyad||'':''}
function reportDate(){return (ensure().tarih||bugunIso()).split('-').reverse().join('/')}
function reportRow(values){return `<tr>${values.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`}
function simpleReportSection(code,title,note,headers,body){return `<table class="ka-payroll-report__section"><thead><tr class="ka-payroll-report__section-title"><th colspan="${headers.length}"><strong>${esc(code)}) ${esc(title)}</strong>${note?` <span>${esc(note)}</span>`:''}</th></tr><tr>${headers.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`}
function reportBody(){
 const s=ensure(),n=sayilar(s),principal=M('yetkili',principalName(reportSchool())),schoolName=M('kurum',okulAdiVarsayilan()),period=`${s.ay} ${s.yil}`,beyan=esc(M('beyan',BEYAN)).replace(/\{dönem\}/gi,`<strong>${esc(period)}</strong>`),D=SECTION_META.D;
 const optional=(section,headers,mapper)=>active(section).length?simpleReportSection(section,M(`${section}_ad`,SECTION_META[section].rapor),`(${M(`${section}_not`,SECTION_META[section].not)})`,headers,active(section).map(mapper).map(reportRow).join('')):'';
 const dRows=active('D').map(x=>[x.tc,x.ad,x.gorev,x.eskiDerece,x.eskiKademe,x.yeniDerece,x.yeniKademe,trDate(x.terfiTarihi)]).map(reportRow).join('');
 const dSection=active('D').length?`<table class="ka-payroll-report__section ka-payroll-report__promotion"><thead><tr class="ka-payroll-report__section-title"><th colspan="8"><strong>D) ${esc(M('D_ad',D.rapor))}:</strong> <span>(${esc(M('D_not',D.not))})</span></th></tr><tr><th rowspan="2">Pers. TC No</th><th rowspan="2">Adı Soyadı</th><th rowspan="2">Görevi / Branşı</th><th colspan="2">Eski</th><th colspan="2">Yeni</th><th rowspan="2">Terfi Tarihi</th></tr><tr><th>Derecesi</th><th>Kademesi</th><th>Derecesi</th><th>Kademesi</th></tr></thead><tbody>${dRows}</tbody></table>`:'';
 return `<article class="ka-payroll-report"><h1 class="ka-payroll-report__title">${esc(M('baslik','MAAŞ DEĞİŞİKLİĞİ BİLDİRİM FORMU'))}</h1><table class="ka-payroll-report__identity"><tbody><tr><th>KURUMUN ADI</th><td>${esc(schoolName)}</td><th>İLGİLİ AY-YIL</th><td>${esc(period)}</td></tr></tbody></table><table class="ka-payroll-report__summary"><thead><tr class="ka-payroll-report__section-title"><th colspan="5"><strong>A) ${esc(M('A_ad','MEVCUT PERSONEL SAYISI'))}:</strong> <span>(${esc(M('A_not','Bu ay içinde görevde olan'))})</span></th></tr><tr><th>GEÇEN AY PERSONEL SAYISI</th><th>BU AY İÇİNDE GİREN PERSONEL SAYISI</th><th>BU AY İÇİNDE ÇIKAN PERSONEL SAYISI</th><th>AYLIKSIZ İZİNDE / ÜCRETSİZ İZİNLİ PERSONEL SAYISI</th><th>BU AY ÖDEME YAPILACAK PERSONEL SAYISI</th></tr></thead><tbody>${reportRow([n.gecenAyPersonelSayisi,n.buAyGiren,n.buAyCikan,n.aylikSizIzinde,n.odeme])}</tbody></table>${optional('B',['Pers. TC No','Adı Soyadı','Görevi / Branşı','Ayrılış Tarihi','Ayrılış Nedeni'],x=>[x.tc,x.ad,x.gorev,trDate(x.tarih),x.neden])}${optional('C',['Pers. TC No','Adı Soyadı','Görevi / Branşı','Başlama Tarihi','Başlama Nedeni'],x=>[x.tc,x.ad,x.gorev,trDate(x.tarih),x.neden])}${dSection}${optional('E',['Pers. TC No','Adı Soyadı','Önceki Durumu','Yeni Durumu'],x=>[x.tc,x.ad,x.onceki,x.yeni])}${optional('F',['Pers. TC No','Adı Soyadı','Kesintinin Nedeni','Ödeneceği Yer / Hesap No','Oranı / Miktarı'],x=>[x.tc,x.ad,x.neden,x.hesapNo,x.oran])}${optional('G',['Pers. TC No','Adı Soyadı','Raporun Başlama Tarihi','Raporun Bitiş Tarihi','7 Günü Geçen Kesinti Yapılacak Gün Sayısı'],x=>[x.tc,x.ad,trDate(x.baslama),trDate(x.bitis),x.gunSayisi])}${optional('H',['Pers. TC No','Adı Soyadı','Ayrıldığı Sendika','Ayrılma Tarihi','Girdiği Sendika','Giriş Tarihi','Üyelik No'],x=>[x.tc,x.ad,x.ayrilanSendika,trDate(x.ayrilmaTarihi),x.girilenSendika,trDate(x.girmeTarihi),x.uyelikNo])}<p class="ka-payroll-report__statement">${beyan}</p><section class="ka-payroll-report__approval"><time>${esc(reportDate())}</time><strong>${esc(M('onay','Olur/Kurum Yetkilisinin'))}</strong><span class="ka-payroll-report__signature-space" aria-hidden="true"></span><dl><div><dt>Adı Soyadı</dt><dd>${esc(principal||'................................')}</dd></div><div><dt>Unvanı</dt><dd>${esc(M('unvan','Okul Müdürü'))}</dd></div><div><dt>İmza</dt><dd></dd></div></dl></section></article>`
}
function print(){if(!canView()){global.toast?.('Bu formu görüntüleme yetkiniz yok.');return false}if(!global.ReportEngine?.printReport){global.toast?.('Rapor motoru hazır değil.');return false}global.ReportEngine.printReport('Maaş Değişikliği Bildirim Formu',reportBody(),{fileName:`Maas_Degisikligi_${ensure().ay}_${ensure().yil}`,yon:'yatay',baslikGoster:false,logoGoster:false,tarihGoster:false,compact:true,kenarBosluk:8,fontSize:7,duzenle:true,sablon:{belge:'maas-degisikligi',ad:'Maaş Değişikliği'}});return true}
function inject(){const root=document.querySelector('[data-documents-module]');if(!root||root.querySelector('[data-document-form="payroll"]'))return;const rowsEl=root.querySelector('.ka-row');if(!rowsEl)return;const b=document.createElement('button');b.type='button';b.className='ka-btn ka-btn--secondary ka-btn--sm';b.dataset.documentForm='payroll';b.dataset.kaPermission='documents.view';b.dataset.kaMinLevel='preview';b.textContent='Maaş Değişikliği Formu';b.onclick=()=>{if(!canView())return global.toast?.('Bu formu görüntüleme yetkiniz yok.');open()};rowsEl.appendChild(b);global.PermissionService?.applyModule?.('documents')}
function open(){if(!canView()){global.toast?.('Bu formu görüntüleme yetkiniz yok.');return false}openSection='';dinle();hazirla();const b=blank();ayAc(b.ay,b.yil);return render()}
/* Sayılar izin ve personel kayıtlarına dayanır: sayfa doğrudan açılsa da yerelden okunur, bayatsa sunucudan tazelenir. */
async function hazirla(){const SE=global.SyncEngine,C=global.COL;if(!SE||!C)return;const t=['ogretmenler','personel','ogretmenIzinleri','personelIzinler','okulBilgileri'].filter(x=>C[x]);try{t.forEach(x=>SE.register(x,C[x]));await SE.localHydrate(t);const kok=document.querySelector('[data-payroll-v2]')?.parentElement;if(kok&&state&&!kok.contains(document.activeElement)){ayAc(state.ay,state.yil);render(kok)}SE.schedule?.(400)}catch(e){console.warn('[Maaş]',e?.message||e)}}
global.PayrollChangeModule={open,render,reset:()=>{state=blank();openSection='D';return state},sayilar,reportBody};
global.addEventListener('koruk:module-ready',e=>{if(e.detail?.name==='documents')requestAnimationFrame(inject)});
})(window);
