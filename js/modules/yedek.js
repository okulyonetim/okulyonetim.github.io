/* Koruk Asistan — Eksiksiz yedek
 * Bu hesabın görebildiği bütün kayıtlar (window.COL'daki her koleksiyon), yüklenen belge ve resimler, yalnız bu cihazda duran öğrenci tanıma formları ve cihaz tercihleri tek .zip dosyasında toplanır:
 *   yedek.json   { versiyon:3, exportTarihi, veri:{tür:[kayıt]}, tanimaFormlari, tercihler, cihazda, eksik }
 *   dosyalar/…   depodaki yoluyla belge ve resimler
 *   OKU.txt      neyin kaç kayıt olduğunu yazan döküm
 * Cihazdaki otomatik yedek (js/core/auto-backup.js) de aynı içeriği buradan alır; yalnız belge ve resim dosyaları onda yoktur.
 * Liste COL'dan türetilir: uygulamaya eklenen yeni koleksiyon kendiliğinden yedeğe girer. Alınamayan bir şey olursa yedek sessizce eksik kalmaz, adıyla bildirilir.
 * Tarih alanları {seconds,nanoseconds} olarak yazılır, geri yüklerken yeniden tarihe çevrilir. Eski .json yedekleri de (versiyon 2) geri yüklenir. */
(function(global){
'use strict';
if(global.KorukYedek)return;
/* Bildirim jetonları cihaza özeldir; başka cihazda ya da sonradan işe yaramaz. */
const HARIC=new Set(['cihazlar']);
/* Yedekte durur ama geri yazılmaz: haberler kaynaktan kendisi gelir ve süresi dolanı silinir. */
const YAZILMAZ=new Set(['haberler']);
const ADLAR={ogretmenler:'Öğretmenler',dersProgrami:'Ders programı',hatirlaticilar:'Hatırlatıcılar',gorevler:'Görevler',evrak:'Evrak takibi',notlar:'Notlar',sosyalKulupler:'Sosyal kulüpler',belirliGunler:'Belirli gün ve haftalar',zumre:'Zümre',sok:'Şube öğretmenler kurulu',bepPlani:'BEP planı',bepDosyalari:'BEP dosyaları',tymmOlcekleri:'TYMM ölçekleri',sinavAnalizleri:'Sınav analizleri',rehberlik:'Rehberlik',maarifRapor:'Maarif raporları',digerEvrak:'Diğer evrak',nobetYerleri:'Nöbet yerleri',nobetAtamalari:'Nöbet atamaları',nobetciAmirleri:'Nöbetçi amirler',resmiTatiller:'Resmî tatiller',periyodikIsler:'Periyodik işler',periyodikSablon:'Periyodik iş şablonları',dersSaatleri:'Ders saatleri',depolamaAyarlari:'Depolama ayarları',hatirlatmaAyarlari:'Hatırlatma ayarları',siniflar:'Sınıflar',veliler:'Öğrenciler ve veliler',servisler:'Servisler',sinavlar:'Yazılı sınavlar',denemeSinavlari:'Deneme sınavları',okulBilgileri:'Okul bilgileri',dersListesi:'Ders listesi',bransListesi:'Branş listesi',servisOturma:'Servis oturma planları',sinifOturma:'Sınıf oturma planları',katPlanlari:'Kat planları',nobetRotasyon:'Nöbet rotasyonu',dokumanlar:'Dokümanlar',yoklama:'Yoklama',haritaFavoriler:'Harita kayıtları',personel:'Personel',odevTakip:'Ödev takibi',notCizelgesi:'Not çizelgeleri',dilekceler:'İzin dilekçeleri',veliGorusmeleri:'Veli görüşmeleri',personelIzinler:'Personel izinleri',ogretmenIzinleri:'Öğretmen izinleri',haberler:'Haberler',haberKaynaklari:'Haber kaynakları',kullanicilar:'Kullanıcılar',roller:'Roller ve yetkiler',ozelMenu:'Özel menü',navDuzeni:'Menü düzeni',konusmalar:'Konuşmalar',mesajlar:'Mesajlar',duyurular:'Duyurular',anketler:'Anketler',kullaniciIstatistikleri:'Kullanım istatistikleri',akademikTakvim:'Akademik takvim',kontrolListeleri:'Kontrol listeleri',kontrolListeTamamlama:'Kontrol listesi işaretleri',denemeSonuclari:'Deneme sonuçları',testSonuclari:'Test sonuçları',yillikPlanBasliklari:'Yıllık plan başlıkları',yillikPlanTanimlari:'Yıllık plan tanımları',ogretmenYillikPlanSecimleri:'Yıllık plan seçimleri',devamsizlikCizelgesi:'Devamsızlık çizelgesi',yillikPlanNotlari:'Yıllık plan notları',ogretmenListeSablon:'Öğretmen listesi şablonları',ogretmenListeKayit:'Öğretmen listesi kayıtları',toplantiCizelgesi:'Toplantı çizelgeleri',idariBilgiler:'Yönetim kayıtları (sosyal etkinlik, brifing, teftiş, acil durum…)',yemekMenuleri:'Yemek menüleri',kurulKomisyonlar:'Kurul ve komisyonlar',tutanaklar:'Tutanaklar',dilekceKayitlari:'Dilekçeler ve etkinlik olurları',kullaniciTercihleri:'Hesap kayıtları (kulüp, öğretmen dosyası, rehberlik, belge şablonları)',optikSablonlar:'Optik form şablonları'};
const ad=t=>ADLAR[t]||t;
/* Aynı koleksiyonda duran ayrı dosyalar dökümde kendi adıyla görünür. */
const BOLUMLER={'acil-plan':'Acil Durum Eylem Planı',brifing:'Brifing Dosyası',teftis:'Teftişe Hazırlık',isg:'İSG Dosyası',sosyal:'Sosyal etkinlik planları'};
const HESAP=[[/^ogretmenDosyasi_/,'Öğretmen Dosyası'],[/^kulup_/,'Kulüp evrakları'],[/^rehberlik_/,'Rehberlik Dosyası'],[/^maas_/,'Maaş değişikliği formları']];
const bolum=(t,x)=>t==='tymmOlcekleri'&&x?.kayit==='sirtlik-sablon'?'Klasör sırtlığı şablonları':(t==='idariBilgiler'||t==='katPlanlari')&&BOLUMLER[x?.tur]||(t==='idariBilgiler'?'Yönetim bilgileri':ad(t));
/* Yedekte olduğu her seferinde adıyla gösterilen dosyalar. */
const ONEMLI=[...Object.values(BOLUMLER),...HESAP.map(h=>h[1]),'Klasör sırtlığı şablonları','Kat planları','Kurul ve komisyonlar','Tutanaklar','Dilekçeler ve etkinlik olurları'];
/* veri → Map(ad → kayıt sayısı) */
function dokum(veri){
 const m=new Map(),ekle=(a,n=1)=>m.set(a,(m.get(a)||0)+n);
 for(const[t,l]of Object.entries(veri||{}))for(const x of Array.isArray(l)?l:[]){ekle(bolum(t,x));if(t==='kullaniciTercihleri')for(const k in x){const h=HESAP.find(q=>q[0].test(k)&&x[k]);if(h)ekle(h[1])}}
 return m;
}
const onemliler=veri=>{const m=dokum(veri);return ONEMLI.map(a=>[a,m.get(a)||0])};
const kisi=()=>global.AKTIF_KULLANICI||global.AppStore?.get?.('session.user')||{};
const damgaMi=v=>v&&typeof v==='object'&&Number.isFinite(v.seconds)&&Number.isFinite(v.nanoseconds)&&Object.keys(v).length===2;
/* Kayıt → JSON'a uygun kopya: tarih ve Firestore damgası tek biçime iner. */
function yazilir(v){
 if(v==null||typeof v!=='object')return v;
 if(Object.prototype.toString.call(v)==='[object Date]'||typeof v.toDate==='function'){const n=(typeof v.toDate==='function'?v.toDate():v).getTime();return Number.isFinite(n)?{seconds:Math.floor(n/1000),nanoseconds:(n%1000+1000)%1000*1e6}:null}
 if(damgaMi(v))return{seconds:v.seconds,nanoseconds:Math.floor(v.nanoseconds/1e6)*1e6};
 if(Array.isArray(v))return v.map(yazilir);
 const o={};for(const k in v){if(v[k]!==undefined&&typeof v[k]!=='function')o[k]=yazilir(v[k])}return o;
}
function okunur(v){
 if(v==null||typeof v!=='object')return v;
 if(damgaMi(v))return new Date(v.seconds*1000+Math.floor(v.nanoseconds/1e6));
 if(Array.isArray(v))return v.map(okunur);
 const o={};for(const k in v)o[k]=okunur(v[k]);return o;
}
/* Karşılaştırma için: alan sırası ve güncelleme damgası önemsizdir. */
function oz(v){const s=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(s):Object.fromEntries(Object.keys(x).sort().map(k=>[k,s(x[k])]))):x;const{guncellenmeTarihi,updatedAt,...k}=yazilir(v);return JSON.stringify(s(k))}

const turler=()=>Object.keys(global.COL||{}).filter(t=>!HARIC.has(t)&&global.SyncEngine?.wanted?.(t)!==false);
const CIHAZDA=/^(folder-spine|rubric-settings:)/;
/* Cihazdaki bütün listeler, koleksiyonuna göre tek türde birleşir (ör. dokumanlarBenim + dokumanlarAcik → dokumanlar; mesajlar:{konuşma} → mesajlar). */
async function kayitlariTopla(){
 const L=global.KorukLocalFirst,u=L?.uid?.(),anlik=await L?.userSnapshot?.(u),onbellek=anlik?.caches||{},bellek=global.AppStore?.state?.data||{};
 const kolTur=Object.fromEntries(Object.entries(global.COL||{}).map(([t,k])=>[k,t])),tanim=Object.fromEntries((global.SyncEngine?.definitions?.()||[]).map(d=>[d.type,d.collection]));
 const m={};
 for(const kaynak of[onbellek,bellek])for(const[t,satirlar]of Object.entries(kaynak)){
  if(!Array.isArray(satirlar))continue;
  const asil=global.COL?.[t]?t:kolTur[tanim[t]]||(t.startsWith('mesajlar:')?'mesajlar':/^dokumanlar[A-Z]/.test(t)?'dokumanlar':'');
  if(!asil||HARIC.has(asil))continue;
  const h=m[asil]||(m[asil]=new Map());satirlar.forEach((x,i)=>h.set(String(x?.id||x?.uid||`sira-${i}`),x));
 }
 /* Yalnız cihazda duran düzenlemeler: klasör sırtlığı tasarımları ve kişisel ölçüt ayarları. */
 return{veri:Object.fromEntries(Object.entries(m).map(([t,h])=>[t,[...h.values()].map(yazilir)])),onbellek,cihazda:Object.fromEntries(Object.entries(anlik?.meta||{}).filter(([k,v])=>v!=null&&CIHAZDA.test(k)))};
}
const zipYukle=async()=>{if(!global.JSZip)await global.AppLoader?.loadScript?.('assets/vendor/jszip.min.js');if(!global.JSZip)throw new Error('Sıkıştırma bileşeni yüklenemedi.');return global.JSZip};
async function formlar(){await global.AppLoader?.loadScript?.('js/modules/student-intake.js');return global.StudentIntake?.store}
function tercihler(){const o={};try{const s=global.localStorage;for(let i=0;i<s.length;i++){const k=s.key(i);if(k?.startsWith('ka-pref:'))o[k.slice(8)]=s.getItem(k)}}catch(_){}return o}

/* Yedeğin kayıt kısmı → {yedek, onbellek, form, formHata} */
async function icerik(){
 const{veri,onbellek,cihazda}=await kayitlariTopla(),yedek={uygulama:'Koruk Asistan',versiyon:3,exportTarihi:new Date().toISOString(),hazirlayan:String(kisi().adSoyad||kisi().ad||''),veri,tercihler:tercihler(),cihazda};
 let form=0,formHata='';
 /* Tanıma formları yalnız cihazda durur ve sağlık bilgisi içerir; yalnız yönetici yedeğine girer. */
 if(kisi().admin===true)try{const f=await(await formlar())?.exportAll?.();if(Array.isArray(f)&&f.length){yedek.tanimaFormlari=f;form=f.length}}catch(e){formHata=String(e?.message||e)}
 return{yedek,onbellek,form,formHata};
}
/* → {blob, ad, ozet:[[ad,sayı]], kayit, dosya, eksik:[…], guncel} */
async function hazirla(ilerleme=()=>{}){
 const bas=Date.now(),L=global.KorukLocalFirst,u=L?.uid?.(),eksik=[];if(!u)throw new Error('Yedek için oturum açık olmalı.');
 let guncel=false;const liste=turler();
 if(global.navigator?.onLine){
  ilerleme('Son kayıtlar sunucudan alınıyor…');
  try{
   await global.SyncEngine?.flush?.();await global.KorukReadOptimized?.initialRemoteSync?.();
   await global.SyncEngine.sync(liste.filter(t=>(global.SyncEngine.definitions()||[]).some(d=>d.type===t)),{force:true,manual:true});
   const zaman=await Promise.all(liste.map(t=>L.meta(u,`lastRemoteSyncAt:${t}`)));
   guncel=zaman.every(z=>Number(z||0)>=bas);
   if(!guncel)liste.forEach((t,i)=>{if(Number(zaman[i]||0)<bas)eksik.push({ad:ad(t),t,neden:'sunucudan yenilenemedi, cihazdaki son hâli yazıldı'})});
  }catch(e){console.warn('[Yedek/eşitleme]',e?.message||e)}
 }
 ilerleme('Kayıtlar toplanıyor…');
 const{yedek,onbellek,form,formHata}=await icerik(),veri=yedek.veri;if(formHata)eksik.push({ad:'Öğrenci tanıma formları',neden:formHata});
 for(const t of liste)if(!veri[t]&&!Array.isArray(onbellek[t])){const v=eksik.find(x=>x.t===t);if(v)v.neden='alınamadı';else eksik.push({ad:ad(t),t,neden:'bu cihaza hiç inmemiş'})}
 const Z=new(await zipYukle())(),D=global.KorukDosyalar,yollar=D?.yollar?.(veri)||[];let dosya=0;
 for(const yol of yollar){
  ilerleme(`Belgeler ve resimler: ${dosya+1}/${yollar.length}`);
  let b=await D.al(yol);if(!b&&global.navigator?.onLine)try{b=await D.indir(yol)}catch(_){}
  if(b){Z.file(`dosyalar/${yol}`,b);dosya++}else eksik.push({ad:`Dosya: ${yol.split('/').pop()}`,neden:'depoda bulunamadı ya da indirilemedi'});
 }
 yedek.eksik=eksik.map(({ad:a,neden})=>({ad:a,neden}));
 const onemli=onemliler(veri),ozet=[...dokum(veri)].filter(x=>!ONEMLI.includes(x[0])).sort((a,b)=>a[0].localeCompare(b[0],'tr')),kayit=Object.values(veri).reduce((a,l)=>a+l.length,0);
 if(form)ozet.push(['Öğrenci tanıma formları',form]);
 Z.file('yedek.json',JSON.stringify(yedek));
 Z.file('OKU.txt',`KORUK ASİSTAN YEDEĞİ\r\n${new Date().toLocaleString('tr-TR')}\r\n\r\nGeri yüklemek için: Ayarlar > Veriler > Yedekten Geri Yükle. Zip dosyasını açmadan seçin.\r\nBu dosyada öğrenci ve veli bilgileri vardır; güvenli yerde saklayın.\r\n\r\nÖNEMLİ DOSYALAR\r\n${onemli.map(([a,n])=>`${a}: ${n||'kayıt yok'}`).join('\r\n')}\r\n\r\nDİĞER KAYITLAR\r\n${ozet.map(([a,n])=>`${a}: ${n}`).join('\r\n')}\r\nBelge ve resim: ${dosya}\r\n${eksik.length?`\r\nALINAMAYANLAR\r\n${eksik.map(x=>`${x.ad}: ${x.neden}`).join('\r\n')}\r\n`:'\r\nEksik yok.\r\n'}`);
 ilerleme('Dosya hazırlanıyor…');
 const blob=await Z.generateAsync({type:'blob',mimeType:'application/zip',compression:'DEFLATE',compressionOptions:{level:6}}),d=new Date(),p=n=>String(n).padStart(2,'0');
 return{blob,ad:`koruk-asistan-yedek-${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}.zip`,onemli,ozet,kayit,dosya,eksik:yedek.eksik,guncel};
}
async function kaydet(blob,dosyaAdi){
 if(typeof global.uygulamaDosyaKaydet==='function'){
  const b64=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result||'').split(',')[1]||'');r.onerror=()=>no(r.error);r.readAsDataURL(blob)});
  return global.uygulamaDosyaKaydet(b64,dosyaAdi,blob.type||'application/zip',false);
 }
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=dosyaAdi;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
}

/* ── geri yükleme ── */
async function ac(dosya){
 const bas=new Uint8Array(await dosya.slice(0,2).arrayBuffer());let zip=null,yedek;
 try{if(bas[0]===0x50&&bas[1]===0x4b){zip=await(await zipYukle()).loadAsync(dosya);yedek=JSON.parse(await zip.file('yedek.json').async('string'))}else yedek=JSON.parse(await dosya.text())}catch(_){throw new Error('Geçersiz yedek dosyası formatı.')}
 if(!yedek?.veri||typeof yedek.veri!=='object')throw new Error('Geçersiz yedek dosyası formatı.');
 return{yedek,zip};
}
/* Yalnız sunucudakinden farklı kayıtlar yazılır; aynı olanlar günlük yazma hakkını harcamaz. Kendi kullanıcı kaydınız değiştirilmez: eski bir yedek sizi dışarıda bırakmasın. */
async function farklar({yedek}){
 const ben=String(kisi().uid||''),plan=[];
 const{veri:simdi}=await kayitlariTopla();
 for(const[t,satirlar]of Object.entries(yedek.veri)){
  if(!Array.isArray(satirlar)||!global.COL?.[t]||HARIC.has(t)||YAZILMAZ.has(t))continue;
  const var_=new Map((simdi[t]||[]).map(x=>[String(x.id||x.uid||''),oz(x)])),yaz=[];
  for(const x of satirlar){const id=String(x?.id||x?.uid||'');if(!id||(t==='kullanicilar'&&id===ben))continue;const y=okunur(x);y.id=id;if(var_.get(id)!==oz(y))yaz.push(y)}
  if(yaz.length)plan.push([t,yaz]);
 }
 return plan;
}
async function geriYukle(paket,plan,ilerleme=()=>{}){
 let kayit=0,dosya=0,form=0;const hata=[];
 for(const[t,l]of plan){ilerleme(`${ad(t)} yükleniyor…`);try{kayit+=await global.DeviceData.setMany(t,global.COL[t],l)}catch(e){hata.push(`${ad(t)}: ${e?.message||e}`)}}
 const{yedek,zip}=paket;
 if(Array.isArray(yedek.tanimaFormlari)&&yedek.tanimaFormlari.length)try{form=await(await formlar())?.importAll?.(yedek.tanimaFormlari)||0}catch(e){hata.push(`Tanıma formları: ${e?.message||e}`)}
 for(const[k,v]of Object.entries(yedek.tercihler||{}))global.KaPrefs?.set?.(k,v);
 for(const[k,v]of Object.entries(yedek.cihazda||{}))if(CIHAZDA.test(k))try{await global.KorukLocalFirst.meta(global.KorukLocalFirst.uid(),k,v)}catch(e){hata.push(`${k}: ${e?.message||e}`)}
 const D=global.KorukDosyalar,girdiler=zip?Object.values(zip.files).filter(f=>!f.dir&&f.name.startsWith('dosyalar/')):[];
 for(const f of girdiler){
  const yol=f.name.slice(9);ilerleme(`Belgeler ve resimler: ${dosya+1}/${girdiler.length}`);
  try{
   const b=await f.async('blob');await D?.sakla?.(yol,b);
   /* Depoda duran dosyaya dokunulmaz; silinmişse yeniden yüklenir. */
   if(global.navigator?.onLine){let var_=true;try{await(global.firebaseStorageHazirla?.()||global.storage).ref(yol).getDownloadURL({ag:true})}catch(_){var_=false}if(!var_)await(global.firebaseStorageHazirla?.()||global.storage).ref(yol).put(b,{contentType:b.type})}
   dosya++;
  }catch(e){hata.push(`${yol.split('/').pop()}: ${e?.message||e}`)}
 }
 global.SyncEngine?.schedule?.(60);
 return{kayit,dosya,form,hata};
}
global.KorukYedek={turler,ad,dokum,onemliler,icerik,yazilir,okunur,oz,kayitlariTopla,hazirla,kaydet,ac,farklar,geriYukle};
})(window);
