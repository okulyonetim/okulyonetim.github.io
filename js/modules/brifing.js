/* Koruk Asistan — Brifing Dosyası
 * Okulun brifing dosyası ekranda A4 sayfalar hâlinde açılır; her alan sayfanın üzerinde düzenlenir ve kendiliğinden kaydedilir.
 * Öğretmen, öğrenci, cinsiyet, yaş, taşıma ve personel sayıları uygulama kayıtlarından dolar; elle değiştirilen alan yeniden otomatiğe döndürülebilir.
 * Sayfalar ekranda ölçülerek yerleşir: her sayfa A4'e tam sığar, uzayan metin sonraki sayfaya geçer, içindekiler ve sayfa numaraları kendiliğinden güncellenir.
 * Kayıt: oy_idariBilgiler/brifing-<yıl> (yönetici). Mantık: brifing-core.js · Word: brifing-word.js · Yazdır/PDF: ReportEngine · Stil: css/design-system-base.css (.brf-*).
 */
(function(global){
'use strict';
if(global.BrifingModule)return;
const C=global.BrifingCore,B=global.SinifBaglam,SC=global.BrifingSecenek,OZ=global.BrifingOzet;
if(!C||!B||!SC||!OZ)throw new Error('Brifing Dosyası için gerekli bileşenler yüklenmedi.');
const {esc}=C,{rows}=B,EK=['personel','servisler','dersListesi','bransListesi','idariBilgiler'],TIP='idariBilgiler';
const MM=96/25.4,OLCEK_ENCOK=2.1,BOS_PAY=.985; /* sayfa gövdesinin en çok %98,5'i dolar: başka cihazın yazı ölçüsü farkına pay */
const KAYNAK={oto:'Uygulama kayıtlarından',hesap:'Tablodan hesaplandı',elle:'Elle yazıldı',liste:'Elle yazılan tablo',belge:'Okulun 2025-2026 dosyasından',miras:'Önceki yılın dosyasından',kayit:'Bu yılın kaydından',bos:'Boş alan'};
let S=null,unsubs=[],zaman=0,cizZaman=0,gorunum='tam';
/* Aynı bilgilerin üç görünümü: tam dosya, elden verilecek özet, ekranda gösterilecek sunum */
const GORUNUM={tam:['Tam dosya','Brifing Dosyası'],ozet:['Özet','Brifing Özeti'],sunum:['Sunum','Brifing Sunumu']};

/* ── veri ── */
const okulKaydi=()=>B.okulKaydi();
const tohumMu=()=>{const o=okulKaydi(),k=`${o.ilkokulKurumKodu||''} ${o.ortaokulKurumKodu||''}`;return/719060|719089/.test(k)||!k.trim()&&/^koruk\b/.test(C.fold(o.okulAdi||'koruk'))};
function canli(){
 const ad=k=>global.SchoolIdentity?.okulAdi?.(k)||okulKaydi()[`${k}Adi`]||'';
 return C.otomatik({okul:okulKaydi(),ogretmenler:rows('ogretmenler'),siniflar:rows('siniflar'),veliler:rows('veliler'),servisler:rows('servisler'),personel:rows('personel'),okulAdlari:{ilkokul:ad('ilkokul'),ortaokul:ad('ortaokul')},mudur:B.okulMuduru()},C.egitimYili());
}
const bugun=()=>new Date().toLocaleDateString('tr-TR',{day:'2-digit',month:'2-digit',year:'numeric'}).replace(/\./g,'/');
function depodan(){return rows(TIP).filter(x=>/^brifing-\d{4}-\d{4}$/.test(String(x?.id||'')))}
function baglam(){
 const kendi=C.belgeKimligi(S.yil),kayitlar=depodan().filter(x=>x.id!==kendi);
 if(S.belge)kayitlar.push(S.belge);
 return{yil:S.yil,simdiki:C.egitimYili(),kayitlar,canli:S.canli,tohum:tohumMu(),bugun:bugun()};
}
const guncelMi=()=>S.yil===C.egitimYili();
function belgeAl(){const x=depodan().find(r=>r.id===C.belgeKimligi(S.yil));S.belge=x?{...x,elle:{...(x.elle||{})}}:{id:C.belgeKimligi(S.yil),elle:{}}}

/* ── kayıt: yazıldıkça, kısa aralıkla; Kaydet düğmesi hemen yazar ve veritabanına ulaştığını denetler ── */
const kullanici=()=>{const u=B.user();return String(u.adSoyad||[u.ad,u.soyad].filter(Boolean).join(' ')||u.kullaniciAdi||'').trim()};
async function kaydet({zorla=false}={}){
 clearTimeout(zaman);zaman=0;if(!S||!S.kirli&&!zorla)return true;
 const D=global.DeviceData,kol=global.COL?.idariBilgiler;if(!D?.set||!kol){global.toast?.('Kayıt hazır değil; biraz sonra yeniden deneyin.');return false}
 const durum=S;durum.kirli=false;
 const veri={tur:'brifing',yil:S.yil,elle:S.belge.elle,son:JSON.stringify(C.sonHal(S.alanlar,cozucu())),kaydeden:kullanici(),kayitZamani:new Date().toISOString()};
 if(guncelMi()&&S.canli)veri.oto=otoJson();
 try{await D.set(TIP,kol,S.belge.id,veri,{merge:true});Object.assign(durum.belge,veri);if(S===durum){durumYaz('Kaydedildi');bilgiYaz()}return true}
 catch(e){durum.kirli=true;console.error('[Brifing/kayıt]',e);global.toast?.('Brifing kaydedilemedi: '+(e?.message||e));return false}
}
const otoJson=()=>JSON.stringify({d:S.canli.d,satir:S.canli.satir});
/* Yazma kuyruğunda bu yılın dosyası kalmadıysa veritabanına ulaşmıştır. */
async function ulastiMi(id){const Q=global.KorukLocalFirst;if(!Q?.flush||!Q.pending)return true;if(!navigator.onLine)return false;try{await Q.flush();return!(await Q.pending()).some(x=>x?.id===id)}catch(_){return false}}
async function kaydetDugmesi(){
 acikAlaniIsle();ciz();if(!await kaydet({zorla:true}))return;
 const ok=await ulastiMi(S.belge.id);
 durumYaz(ok?'Veritabanına kaydedildi':'Cihaza kaydedildi');global.toast?.(ok?`${S.yil} brifing dosyası veritabanına kaydedildi.`:'Cihaza kaydedildi; internet bağlantısı gelince veritabanına gönderilecek.');
}
/* Yılın dosyası veritabanında yoksa ya da kayıtlardan gelen sayılar değiştiyse, dosya açıkken kendiliğinden kaydedilir. */
let otoZaman=0;
function otoKaydet(){
 clearTimeout(otoZaman);if(!S?.esitlendi)return;
 otoZaman=setTimeout(()=>{
  if(!S||!kokBul()||S.kirli)return;const hazir=!guncelMi()||S.canli&&rows('ogretmenler').length&&rows('veliler').length;
  if(hazir&&(!S.belge.son||guncelMi()&&S.belge.oto!==otoJson()))kaydet({zorla:true});
 },2500);
}
function kirlet(){S.kirli=true;durumYaz('Kaydediliyor…');clearTimeout(zaman);zaman=setTimeout(kaydet,700)}
/* l: [[anahtar,değer]…] — birlikte yazılanlar tek adımda geri alınır */
function yazHepsi(l){
 S.geri.push(l.map(([k])=>[k,k in S.belge.elle?S.belge.elle[k]:null]));if(S.geri.length>60)S.geri.shift();
 for(const [k,v] of l)S.belge.elle[k]=v;kirlet();
}
const yaz=(k,v)=>yazHepsi([[k,v]]);
function geriAl(){const l=S.geri.pop();if(!l)return;for(const [k,v] of l)S.belge.elle[k]=v;kirlet();ciz()}

/* ── alan düzenleme ── */
const cozucu=()=>C.cozucu(baglam());
const listeAnahtari=k=>{const m=/^L:([^:]+):(\d+):(.+)$/.exec(k);return m?{ad:m[1],i:Number(m[2]),kol:m[3]}:null};
/* Alanı yazar; değer uygulamadan gelenle aynıysa elle kayıt kaldırılır. Değişiklik olduysa true. */
function degistir(k,v){
 const L=listeAnahtari(k),c=cozucu();
 if(L){const l=c.liste(L.ad).map(r=>({...r}));if(!l[L.i]||String(l[L.i][L.kol]??'')===v)return false;l[L.i][L.kol]=v;yaz(L.ad,l);return true}
 const a=S.alanlar.get(k);if(a&&a.v===v)return false;
 yaz(k,a&&a.oto!==undefined&&String(a.oto)===v&&S.belge.elle[k]!=null?null:v);return true;
}
function otomatigeDon(k){if(S.belge.elle[k]==null)return false;yaz(k,null);return true}
function satirEkle(ad){const l=cozucu().liste(ad).map(r=>({...r}));const bos=l.length?Object.fromEntries(Object.keys(l[0]).map(k=>[k,''])):YENI[ad]||{ad:''};l.push({...bos});yaz(ad,l);return l.length-1}
const YENI={mudurler:{bas:'',bit:'',ad:''},odalar:{ad:'',s:''},teknoloji:{ad:'',s:''},alanlar:{bina:'',bahce:'',top:''},katlar:{ad:'',idari:'',sinif:''},bina:{yapi:'',kat:'',isinma:'',su:'',yil:''},pbina:{yapi:'',kat:'',isinma:'',su:'',yil:''}};
function satirSil(ad,i){const l=cozucu().liste(ad).slice();l.splice(i,1);yaz(ad,l)}
/* Tablodaki silinebilir satır sayısı (toplam hariç; birlikte silinen satırlar tek sayılır). */
function satirSayisi(liste,ekle){for(const b of S.model.tum)for(const m of b.maddeler)for(const p of m.parca)if(ekle?p.ekle===ekle:liste&&p.liste===liste)return new Set(p.satir.filter(r=>!r.top).map(r=>r.ek!==undefined?`+${r.ek}`:String(r.id))).size;return 0}
function satirGizle(ad,id){yaz(`${ad}-`,[...new Set([...cozucu().liste(`${ad}-`),String(id)])])}

/* ── açılır liste ── */
function secenekOrtami(){
 const metin=(l,...k)=>l.map(x=>typeof x==='string'?x:k.map(a=>x?.[a]).find(Boolean)).filter(Boolean),onceki=depodan().filter(x=>x.id!==S.belge.id);
 return{yil:S.yil,bugun:bugun(),ogretmenler:rows('ogretmenler').filter(t=>t&&t.aktif!==false).map(t=>({ad:B.adBicimi(B.adSoyad(t)),yonetici:/m[üu]d[üu]r/i.test(t.unvan||'')||String(t.id)===String(okulKaydi().mudurId||'')})).filter(t=>t.ad),
  dersler:metin(rows('dersListesi'),'ad'),branslar:metin([...rows('bransListesi'),...rows('ogretmenler').map(t=>t?.brans)],'ad'),gorevler:metin([...C.PERSONEL.map(p=>p[1]),...rows('personel')],'gorev'),guzergahlar:metin(rows('servisler'),'guzergah','servisAdi'),
  gecmis:k=>{const L=listeAnahtari(k);return[...onceki.map(x=>x.elle),C.yillar().length>1&&tohumMu()&&S.yil!==C.ILK_YIL?C.TOHUM.elle:null].filter(Boolean).flatMap(e=>L?(Array.isArray(e[L.ad])?e[L.ad].map(r=>r?.[L.kol]):[]):[e[k]]).filter(v=>typeof v==='string'&&v.trim())}};
}
const secenekler=k=>{if(!S.ortam)S.ortam=secenekOrtami();return SC.al(k,S.ortam)};
let menu=null;
function menuKapat(){menu?.el.remove();menu=null}
function menuYerlestir(){
 if(!menu)return;const r=menu.alan.getBoundingClientRect(),v=global.visualViewport,H=v?v.height:global.innerHeight,W=document.documentElement.clientWidth,m=menu.el,bosluk=6;
 if(r.bottom<0||r.top>H){m.hidden=true;return}m.hidden=false;
 const g=Math.min(W-16,Math.max(260,Math.min(r.width,520)));m.style.width=`${g}px`;m.style.left=`${Math.max(8,Math.min(r.left,W-g-8))}px`;
 const alt=H-r.bottom-bosluk-8,ust=r.top-bosluk-8,asagi=alt>=Math.min(220,m.scrollHeight)||alt>=ust;m.style.maxHeight=`${Math.max(120,Math.min(320,asagi?alt:ust))}px`;
 m.style.top=asagi?`${r.bottom+bosluk}px`:`${Math.max(8,r.top-bosluk-m.offsetHeight)}px`;
}
function menuCiz(){
 const v=metinOku(menu.alan),l=menu.s.ayrac?SC.parcala(v,menu.s.ayrac):[v.trim()];
 menu.el.innerHTML=`<small class="ka-muted">${menu.s.ayrac?'Birden çok seçebilirsiniz; kendi metninizi de yazabilirsiniz.':'Listeden seçin ya da kendiniz yazın.'}</small>${menu.s.l.map((x,i)=>`<button type="button" role="option" aria-selected="${l.includes(x)}" data-sec="${i}">${esc(x)}</button>`).join('')}`;
}
function menuAc(e){
 menuKapat();const s=e.dataset.dilim?null:secenekler(e.dataset.k);if(!s)return;
 const el=document.createElement('div');el.className='brf-menu';el.setAttribute('role','listbox');el.setAttribute('aria-label','Hazır seçenekler');
 menu={el,alan:e,s};document.body.appendChild(el);menuCiz();menuYerlestir();
 el.addEventListener('pointerdown',ev=>{if(ev.pointerType==='mouse')ev.preventDefault()});el.addEventListener('mousedown',ev=>ev.preventDefault());
 el.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-sec]');if(!b||!menu)return;const {alan:a,s:q}=menu,y=menu.el.scrollTop,v=SC.degistir(metinOku(a),q.l[Number(b.dataset.sec)],q.ayrac);
  a.innerText=v;
  if(q.ayrac){sonaGit(a);menuCiz();menu.el.scrollTop=y;menuYerlestir();return}
  const k=a.dataset.k;menuKapat();if(degistir(k,v)){S.ciziliyor=true;a.blur();S.ciziliyor=false;ciz()}else a.blur();
 });
}

/* ── sayfalama ── */
function olcer(kok){
 const d=document.createElement('div');d.className='ka-report brf-olcer';d.innerHTML='<section class="brf-sayfa"><div class="brf-govde"></div></section>';kok.appendChild(d);
 const s=d.firstChild,g=s.firstChild;s.style.cssText='height:auto;overflow:visible;--brf-s:1';const bellek=new Map();
 return{el:d,olc(html,x=1){const ad=x+html;let h=bellek.get(ad);if(h===undefined){s.style.setProperty('--brf-s',x);g.innerHTML=html;h=g.getBoundingClientRect().height;s.style.setProperty('--brf-s',1);bellek.set(ad,h)}return h},olcek(html,H){
  const sigar=x=>{s.style.setProperty('--brf-s',x);return g.getBoundingClientRect().height<=H};g.innerHTML=html;
  let lo=1,hi=OLCEK_ENCOK;if(!sigar(1)){lo=.6;hi=1}else if(sigar(hi)){s.style.setProperty('--brf-s',1);return hi}
  for(let i=0;i<7;i++){const o=(lo+hi)/2;if(sigar(o))lo=o;else hi=o}
  s.style.setProperty('--brf-s',1);return Math.floor(lo*100)/100}};
}
/* Okul adı tek satıra sığar: yazı boyu, satır genişliğine göre en büyük değere ayarlanır. */
function tekSatir(d,a,sinif,enPt,mm){
 const s=document.createElement('section');s.className=`brf-sayfa ${sinif==='kapak'?'brf-kapak':''}`;s.innerHTML=`<div class="${sinif==='kapak'?'':'brf-ust'}"><span class="brf-okul"></span></div>`;d.appendChild(s);
 const e=s.querySelector('.brf-okul');e.style.cssText=`display:inline-block;position:absolute;font-weight:700;font-size:${enPt}pt`;e.textContent=a.v;const w=e.getBoundingClientRect().width;s.remove();
 a.pt=Math.max(6,Math.floor(Math.min(enPt,enPt*mm*MM*.98/Math.max(w,1))*10)/10);
}
function govdeYuksekligi(d,ust){const s=document.createElement('div');s.innerHTML=C.sayfaHtml(ust,'','1');d.appendChild(s);const h=s.querySelector('.brf-govde').getBoundingClientRect().height;s.remove();return h}
/* Sunum sayfasında yazının sığdığı en büyük ölçek (hiç sığmıyorsa 0) */
function slaytOlcer(d){return html=>{
 const k=document.createElement('div');k.innerHTML=html;d.appendChild(k);const s=k.firstChild,g=s.querySelector('.brf-sl-govde'),ic=g.firstChild;
 const sigar=x=>{s.style.setProperty('--brf-y',x);return ic.getBoundingClientRect().height<=g.getBoundingClientRect().height*.94};let lo=.55,hi=1.35;
 try{if(sigar(hi))return hi;if(!sigar(lo))return 0;for(let i=0;i<7;i++){const o=(lo+hi)/2;if(sigar(o))lo=o;else hi=o}return Math.floor(lo*100)/100}finally{k.remove()}
}}
/* → .brf-sayfa HTML dizisi */
function sayfala(kok){
 const M=C.model(baglam()),o=olcer(kok);M.kapak.foto=C.kapakResmi(rows(TIP),S.yil);S.model=M;S.alanlar=new Map();
 const topla=a=>{if(a?.k)S.alanlar.set(a.k,a)};[M.ust.okul,M.kapak.il,M.kapak.okul,M.kapak.alt].forEach(topla);
 for(const b of M.tum)for(const m of b.maddeler)for(const p of m.parca){topla(p.a);(p.satir||[]).forEach(r=>r.c.forEach(c=>topla(c.a)))}M.imza.c.forEach(c=>topla(c.a));
 S.ozet=OZ.veri(M,cozucu());S.ozet.metinler.forEach(x=>topla(x.a));
 try{
  tekSatir(o.el,M.ust.okul,'ust',16,148);tekSatir(o.el,M.kapak.okul,'kapak',22,178);
  if(gorunum==='sunum')return OZ.slaytlar(M,S.ozet,slaytOlcer(o.el));
  const H=govdeYuksekligi(o.el,M.ust)*BOS_PAY;if(gorunum==='ozet')return OZ.ozetSayfalari(M,S.ozet,o,H);
  const y=C.yerlestir(M,o.olc,H),ic=C.icindekilerSayfalari(y.icindekiler);
  return[C.kapakHtml(M.kapak),...ic.map((h,i)=>C.sayfaHtml(M.ust,h,C.ROMA[i+2],{sinif:'brf-onsayfa',olcek:o.olcek(h,H)})),...y.sayfalar.map((h,i)=>C.sayfaHtml(M.ust,h,i+1,{olcek:o.olcek(h,H)}))];
 }finally{o.el.remove()}
}

/* ── ekran ── */
const kokBul=()=>document.querySelector('[data-brf-page]');
const DUZ=(()=>{try{const d=document.createElement('div');d.contentEditable='plaintext-only';return d.contentEditable==='plaintext-only'?'plaintext-only':'true'}catch(_){return'true'}})();
/* Kayıt durumu kısa süre görünür; son kaydın zamanı sayfanın üstündedir. */
let durumZaman=0;
function durumYaz(t){const e=kokBul()?.querySelector('[data-brf-kayit]');if(!e)return;e.textContent=t;clearTimeout(durumZaman);durumZaman=setTimeout(()=>{e.textContent=''},4000)}
function olcekUygula(){
 const p=kokBul(),t=p?.querySelector('[data-brf-tuval]'),k=p?.querySelector('[data-brf-kagitlar]');if(!k)return;
 const sig=Math.min(1,Math.max(.25,(t.clientWidth-2)/((gorunum==='sunum'?297:210)*MM)));S.sig=sig;k.style.zoom=S.zoom||sig;
 const e=p.querySelector('[data-brf-olcek]');if(e)e.textContent=`%${Math.round((S.zoom||sig)*100)}`;
}
function bilgiYaz(){
 const p=kokBul(),kp=p?.querySelector('[data-brf-kapak]'),var2=!!S.model?.kapak.foto;
 if(kp&&kp.dataset.var!==String(var2)){kp.dataset.var=String(var2);kp.innerHTML=`<span class="ka-muted">Kapak resmi (okul binası)</span><button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-brf-resim>${var2?'Resmi değiştir':'Resim seç'}</button>${var2?'<button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-brf-resim-sil>Resmi kaldır</button>':''}`}
 const e=p?.querySelector('[data-brf-bilgi]');if(!e)return;const t=new Date(S.belge.kayitZamani||NaN),var_=Number.isFinite(t.getTime());
 e.textContent=var_?`${S.yil} dosyasının son kaydı: ${t.toLocaleString('tr-TR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})}${S.belge.kaydeden?` · ${S.belge.kaydeden}`:''}`:`${S.yil} dosyası henüz kaydedilmedi.`;
 const kayitli=new Set(depodan().map(x=>x.id));p.querySelectorAll('[data-brf-yil] option').forEach(o=>{const m=`${o.value}${kayitli.has(C.belgeKimligi(o.value))?' · kayıtlı':''}`;if(o.textContent!==m)o.textContent=m});
}
const yakin=n=>{S.zoom=Math.max(.3,Math.min(2,Math.round(((S.zoom||S.sig)+n)*10)/10));olcekUygula()};
function eksikKarti(){
 const l=guncelMi()?S.canli?.eksik||[]:[];if(!l.length)return'';
 return`<article class="ka-card"><div class="ka-card__body ka-stack"><strong>Sayıları tamamlamak için eksik kayıtlar</strong><ul class="brf-eksik">${l.map((x,i)=>`<li><span>${esc(x.m)}</span><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-brf-git="${i}">Kayıtlara git</button>${x.yas?'<button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-brf-yas>e-Okul yaş listesi yükle</button>':''}</li>`).join('')}</ul></div></article>`;
}
function render(kok=document.getElementById('v2ModuleRoot')){
 if(!kok)return false;
 kok.innerHTML=`<section class="brf-page" data-brf-page>
 <header class="brf-head"><h2>Brifing Dosyası</h2><p class="ka-muted">Alana dokunun; açılan listeden seçin ya da kendiniz yazın. Her yılın dosyası veritabanında ayrı saklanır, yeni yıl önceki yılın bilgileriyle başlar. Sayılar uygulama kayıtlarından dolar; elle yazdıklarınız ekranda turuncu görünür, çıktıda normal renktedir.</p></header>
 <div class="brf-gorunum" role="tablist" aria-label="Görünüm">${Object.entries(GORUNUM).map(([k,x])=>`<button type="button" role="tab" class="ka-tab" data-brf-gor="${k}">${x[0]}</button>`).join('')}</div>
 <article class="ka-card"><div class="ka-card__body ka-stack"><div class="ka-grid"><label class="ka-field"><span class="ka-field__label">Eğitim-öğretim yılı</span><select class="ka-select" data-brf-yil>${C.yillar().map(y=>`<option value="${y}"${y===S.yil?' selected':''}>${y}</option>`).join('')}</select></label><label class="ka-field" data-brf-yalniz="tam"><span class="ka-field__label">Bölüme git</span><select class="ka-select" data-brf-bolum></select></label></div>
 <small class="ka-muted" data-brf-yalniz="ozet sunum">Sayılar tam dosyadan gelir ve orada değiştirilir. Buradaki metinleri dokunup kısaltabilirsiniz; tam dosyadaki metin değişmez.</small>
 <div class="brf-eylem brf-eylem--yazdir"><button type="button" class="ka-btn ka-btn--primary" data-brf-sun data-brf-yalniz="sunum">Sunumu başlat</button><button type="button" class="ka-btn ka-btn--primary" data-brf-yalniz="tam ozet" data-brf-kaydet>Kaydet</button><button type="button" class="ka-btn ka-btn--secondary" data-brf-yazdir>Yazdır / PDF</button><button type="button" class="ka-btn ka-btn--secondary" data-brf-yalniz="tam ozet" data-brf-word>Word olarak indir</button><button type="button" class="ka-btn ka-btn--secondary" data-brf-yalniz="tam" data-brf-icerik>Bölümleri düzenle</button><button type="button" class="ka-btn ka-btn--secondary" data-brf-yalniz="ozet sunum" data-brf-ozicerik>İçeriği seç</button></div>
 <div class="brf-eylem" data-brf-yalniz="tam sunum" data-brf-kapak></div><input type="file" accept="image/*" data-brf-dosya hidden><small class="ka-muted" data-brf-bilgi></small></div></article>
 <div data-brf-eksik>${eksikKarti()}</div>
 <div class="brf-tuval" data-brf-tuval><div class="ka-report brf-kagitlar" data-brf-kagitlar></div></div>
 <div class="brf-arac" data-brf-arac><span class="brf-bilgi" data-brf-durum></span><span data-brf-eylemler class="brf-eylem"></span><small class="ka-muted" data-brf-kayit role="status"></small><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-brf-geri hidden>Geri al</button><span class="brf-zum" role="group" aria-label="Sayfa boyutu"><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-brf-kucult aria-label="Uzaklaştır" title="Uzaklaştır">−</button><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-brf-sigdir aria-label="Sayfayı ekrana sığdır" title="Ekrana sığdır"><span data-brf-olcek></span></button><button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-brf-buyut aria-label="Yakınlaştır" title="Yakınlaştır">+</button></span></div>
 </section>`;
 baglan(kok.querySelector('[data-brf-page]'));ciz();return true;
}
/* Sayfaları yeniden kurar; odak (varsa) aynı alana döner. */
function ciz(odak=''){
 const p=kokBul();if(!p||!S)return;clearTimeout(cizZaman);
 menuKapat();S.ortam=null;if(guncelMi())S.canli=canli();else S.canli=null;
 const k=p.querySelector('[data-brf-kagitlar]'),t=p.querySelector('[data-brf-tuval]'),x=t.scrollLeft;
 S.ciziliyor=true;
 p.querySelectorAll('[data-brf-gor]').forEach(b=>{const v=b.dataset.brfGor===gorunum;b.setAttribute('aria-selected',v);b.classList.toggle('active',v)});p.querySelectorAll('[data-brf-yalniz]').forEach(e=>{e.hidden=!e.dataset.brfYalniz.split(' ').includes(gorunum)});k.classList.toggle('brf-kagitlar--yatay',gorunum==='sunum');
 S.sayfalar=sayfala(p);k.innerHTML=S.sayfalar.map(h=>`<div class="brf-kagit">${h}</div>`).join('');
 k.querySelectorAll('.brf-a').forEach(e=>{e.setAttribute('contenteditable',DUZ);e.setAttribute('spellcheck','false');e.tabIndex=0;if(!e.dataset.dilim&&secenekler(e.dataset.k))e.classList.add('brf-secenekli')});
 p.querySelector('[data-brf-eksik]').innerHTML=eksikKarti();
 const b=p.querySelector('[data-brf-bolum]');b.innerHTML='<option value="">Seçin…</option>'+S.model.bolumler.map(z=>`<option value="${z.no}">${z.no}. ${esc(z.ad)}</option>`).join('');
 olcekUygula();t.scrollLeft=x;
 if(odak){const e=k.querySelector(`[data-k="${CSS.escape(odak)}"]`);if(e){e.focus({preventScroll:true});sonaGit(e);aracCiz(e);menuAc(e)}}else aracCiz(null);
 S.ciziliyor=false;p.querySelector('[data-brf-geri]').hidden=!S.geri.length;bilgiYaz();otoKaydet();pencere?.ciz();
}
function sonaGit(e){try{const r=document.createRange();r.selectNodeContents(e);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r)}catch(_){}}
const metinOku=e=>String(e.innerText??e.textContent??'').replace(/\u200b/g,'').replace(/\u00a0/g,' ').replace(/\r/g,'').replace(/\n+$/,'');
function alanDegeri(e){
 if(!e.dataset.dilim)return e.matches('.brf-metin')?metinOku(e):metinOku(e).trim();
 /* sayfalara bölünmüş uzun metin: bütün parçalar birleştirilir */
 const l=[...kokBul().querySelectorAll(`.brf-kagit [data-k="${CSS.escape(e.dataset.k)}"]`)];
 return l.map((x,i)=>metinOku(x)+(i<l.length-1?{satir:'\n',bosluk:' '}[x.dataset.bag]||'':'')).join('');
}
function aracCiz(e){
 const p=kokBul();if(!p)return;const d=p.querySelector('[data-brf-durum]'),y=p.querySelector('[data-brf-eylemler]');if(!d||!y)return;
 if(!e){d.textContent='';y.innerHTML='';return}
 const k=e.dataset.k,a=S.alanlar.get(k),ad=e.closest('.brf-madde')?.querySelector('.brf-ad span')?.textContent||'',t=e.closest('table'),tr=e.closest('tr'),dg=[];
 const elle=S.belge.elle[k]!=null,oto=a?.oto;
 d.textContent=[ad,KAYNAK[elle?'elle':a?.s]||'',elle&&oto!==undefined?`uygulamadaki değer: ${oto===''?'boş':oto}`:''].filter(Boolean).join(' · ');
 if(elle)dg.push(`<button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-is="oto">${oto!==undefined?'Otomatik değere dön':'İlk hâline dön'}</button>`);
 const l=t?.dataset.liste||(t?.dataset.ekle?t.dataset.ekle+'+':'');
 if(l){dg.push('<button type="button" class="ka-btn ka-btn--secondary ka-btn--sm" data-is="ekle">Satır ekle</button>');if(tr?.dataset.ek!==undefined||tr?.dataset.id!==undefined)dg.push('<button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-is="sil">Satırı sil</button>');if(t.dataset.ekle&&cozucu().liste(`${t.dataset.ekle}-`).length)dg.push('<button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-is="getir">Silinen satırları getir</button>')}
 if(e.closest('.brf-madde')?.dataset.icerik)dg.push('<button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-is="gizle">Maddeyi gizle</button>');
 y.innerHTML=dg.join('');y.dataset.icerik=e.closest('.brf-madde')?.dataset.icerik||'';y.dataset.alan=k;y.dataset.liste=l;y.dataset.ekle=t?.dataset.ekle||'';y.dataset.ek=tr?.dataset.ek??'';y.dataset.id=tr?.dataset.id??'';
}
function isYap(y,is){
 const {alan:k,liste,ekle,ek,id,icerik}=y.dataset;
 if(is==='oto'){if(otomatigeDon(k))ciz(k)}
 else if(is==='ekle'){const i=satirEkle(liste),kol=Object.keys(YENI[liste]||{ad:''});ciz(`L:${liste}:${i}:${kol.includes('ad')?'ad':kol[0]}`)}
 else if(is==='gizle'){icerikAc(icerik,false);global.toast?.('Madde gizlendi. “Bölümleri düzenle” ile yeniden açabilirsiniz.')}
 else if(is==='sil'){if(satirSayisi(liste,ekle)<2){global.toast?.('Tablonun son satırı silinemez; maddeyi gizleyebilirsiniz.');return}if(ek!=='')satirSil(liste,Number(ek));else satirGizle(ekle,id);ciz()}
 else if(is==='getir'){yaz(`${ekle}-`,[]);ciz()}
}
function baglan(p){
 const k=p.querySelector('[data-brf-kagitlar]');
 const isle=e=>{const v=alanDegeri(e);return degistir(e.dataset.k,v)};
 k.addEventListener('focusin',ev=>{const e=ev.target.closest('.brf-a');if(!e||S.ciziliyor)return;aracCiz(e);menuAc(e);if((S.zoom||S.sig)<.7){S.zoom=.95;olcekUygula();requestAnimationFrame(()=>{e.scrollIntoView({block:'center',inline:'center'});menuYerlestir()})}});
 k.addEventListener('focusout',ev=>{
  const e=ev.target.closest('.brf-a');if(!e||S.ciziliyor||!e.isConnected)return;
  menuKapat();const sonraki=ev.relatedTarget?.closest?.('.brf-a')?.dataset.k||'';
  if(isle(e)){clearTimeout(cizZaman);if(ev.relatedTarget?.closest?.('[data-brf-arac]'))S.bekleyenCizim=true;else cizZaman=setTimeout(()=>ciz(sonraki),0)}
 });
 k.addEventListener('keydown',ev=>{
  const e=ev.target.closest('.brf-a');if(!e)return;
  if(ev.key==='Escape'){ev.preventDefault();if(menu){menuKapat();return}e.textContent=S.alanlar.get(e.dataset.k)?.v??'';e.blur();return}
  if(ev.key==='Enter'&&!e.classList.contains('brf-metin')){ev.preventDefault();const l=[...k.querySelectorAll('.brf-a')],n=l[l.indexOf(e)+1];n?n.focus():e.blur()}
 });
 k.addEventListener('input',()=>{if(menu){menuCiz();menuYerlestir()}});
 if(DUZ==='true')k.addEventListener('paste',ev=>{ev.preventDefault();document.execCommand('insertText',false,ev.clipboardData?.getData('text/plain')||'')});
 p.addEventListener('mousedown',ev=>{if(ev.target.closest('[data-is]'))ev.preventDefault()});
 p.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.is){const y=b.closest('[data-brf-eylemler]'),e=document.activeElement?.closest?.('.brf-kagit .brf-a');if(e&&b.dataset.is!=='oto')isle(e);S.bekleyenCizim=false;isYap(y,b.dataset.is);return}
  if(b.dataset.brfGor){if(b.dataset.brfGor!==gorunum){acikAlaniIsle();gorunum=b.dataset.brfGor;S.zoom=0;ciz()}return}
  if(b.matches('[data-brf-sun]')){acikAlaniIsle();ciz();OZ.sun(S.sayfalar.map(h=>h.replace(/ brf-a--elle/g,'')));return}if(b.matches('[data-brf-ozicerik]')){acikAlaniIsle();ciz();ozetPenceresi();return}
  if(b.matches('[data-brf-kucult]'))yakin(-.1);else if(b.matches('[data-brf-buyut]'))yakin(.1);else if(b.matches('[data-brf-sigdir]')){S.zoom=0;olcekUygula()}
  else if(b.matches('[data-brf-geri]'))geriAl();else if(b.matches('[data-brf-resim]'))p.querySelector('[data-brf-dosya]').click();else if(b.matches('[data-brf-resim-sil]'))mesgul(b,()=>kapakYaz(''));
  else if(b.matches('[data-brf-kaydet]'))mesgul(b,kaydetDugmesi);else if(b.matches('[data-brf-yazdir]'))mesgul(b,yazdir);else if(b.matches('[data-brf-word]'))mesgul(b,()=>word());else if(b.matches('[data-brf-icerik]')){acikAlaniIsle();ciz();icerikPenceresi()}
  else if(b.matches('[data-brf-yas]'))mesgul(b,async()=>{if(!global.PeopleImportUI)await global.AppLoader?.loadScript?.('js/modules/people-import.js');global.PeopleImportUI.yasListesiSec()});
  else if(b.dataset.brfGit!==undefined){const g=S.canli.eksik[Number(b.dataset.brfGit)]?.git;if(g)global.ShellUI?.routeModule?.(g[0],{page:g[1]})}
  if(S?.bekleyenCizim){S.bekleyenCizim=false;ciz()}
 });
 p.querySelector('[data-brf-yil]').addEventListener('change',async ev=>{const y=ev.target.value;await kaydet();S={...yeniDurum(),yil:y,esitlendi:S.esitlendi};belgeAl();ciz()});
 p.querySelector('[data-brf-dosya]').addEventListener('change',async ev=>{const f=ev.target.files?.[0];ev.target.value='';if(!f)return;try{const r=await resimYerlestir(f);if(r)await kapakYaz(r)}catch(e){console.error('[Brifing/kapak]',e);global.toast?.(e?.message||'Resim eklenemedi.')}});
 p.querySelector('[data-brf-bolum]').addEventListener('change',ev=>{k.querySelector(`[data-bolum="${ev.target.value}"]`)?.closest('.brf-kagit')?.scrollIntoView({behavior:'smooth',block:'start'});ev.target.value=''});
}
async function mesgul(b,f){if(b.disabled)return;const t=b.textContent;b.disabled=true;b.textContent=b.matches('[data-brf-kaydet]')?'Kaydediliyor…':'Hazırlanıyor…';try{await f()}catch(e){console.error('[Brifing]',e);global.toast?.('Brifing hazırlanamadı: '+(e?.message||e))}finally{b.disabled=false;b.textContent=t}}

/* ── bölüm ve içerik seçimi ── */
let pencere=null;
const yeniKimlik=on=>`${on}-${Date.now().toString(36)}${Math.floor(Math.random()*1296).toString(36)}`;
function icerikAc(id,acik){const l=cozucu().liste('icerik-').filter(x=>x!==id);yaz('icerik-',acik?l:[...l,id]);ciz()}
const bolumAdi=b=>b.kod==='IV'?`${b.ad} (Pansiyon)`:b.ad;
function icerikListesi(acik){
 const L=cozucu().liste,no=new Map(S.model.bolumler.map(b=>[b.kod,b.no])),dg=(is,id,t)=>`<button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-ic="${is}" data-id="${esc(id)}">${t}</button>`;
 const kutu=(id,ad,gizli,ek='',sinif='')=>`<div class="brf-ic-satir${sinif}"><label><input type="checkbox" data-ic-sec="${esc(id)}"${gizli?'':' checked'}><span>${esc(ad)}</span></label>${ek}</div>`;
 return`<fieldset class="brf-ic-konu"><legend>Okulda yoksa işaretini kaldırın</legend>${C.KONULAR.map(k=>`<label><input type="checkbox" data-ic-konu="${k.id}"${C.konuAcik(k,L)?' checked':''}><span>${esc(k.ad)}</span></label>`).join('')}</fieldset>`+
 S.model.tum.map(b=>`<details class="brf-ic-bolum" data-ic-bolum="${esc(b.kod)}"${acik.has(b.kod)?' open':''}><summary><input type="checkbox" data-ic-sec="${esc(b.kod)}" aria-label="${esc(bolumAdi(b))} bölümünü göster"${b.gizli?'':' checked'}><span><b>${no.get(b.kod)||'—'}</b> ${esc(bolumAdi(b))}</span><small class="ka-muted">${b.gizli?'gizli':`${b.maddeler.filter(m=>!m.gizli).length}/${b.maddeler.length}`}</small></summary>
 ${b.maddeler.map(m=>{const s=[...new Set(m.parca.filter(p=>p.gizli).map(p=>p.ekle))];return kutu(m.id,m.ad,m.gizli,(s.length?dg('getir',s.join(' '),'Silinen satırları getir'):'')+(m.ek?dg('duzenle',m.id,'Düzenle')+dg('sil',m.id,'Sil'):''))+m.alt.map(a=>kutu(a.id,a.ad,a.gizli,'',' brf-ic-satir--alt')).join('')}).join('')}
 <div class="brf-eylem">${dg('madde',b.kod,'+ Madde ekle')}${b.ek?dg('bolum-ad',b.kod,'Bölüm adını değiştir')+dg('bolum-sil',b.kod,'Bölümü sil'):''}</div></details>`).join('');
}
/* f: {is:'madde'|'bolum', id?, …alanlar} */
function icerikFormu(f){
 const alan=(ad,ic)=>`<label class="ka-field"><span class="ka-field__label">${ad}</span>${ic}</label>`,yazi=(k,v,ip='')=>`<input class="ka-input" data-f="${k}" maxlength="160" value="${esc(v||'')}" placeholder="${esc(ip)}">`,sec=(k,l,v)=>`<select class="ka-select" data-f="${k}">${l.map(x=>`<option value="${esc(x[0])}"${x[0]===v?' selected':''}>${esc(x[1])}</option>`).join('')}</select>`;
 if(f.is==='bolum')return alan('Bölüm adı',yazi('ad',f.ad,'Örnek: Taşımalı Eğitim'))+(f.id?'':alan('İlk maddenin adı',yazi('madde',f.madde,'Örnek: Taşıma ile İlgili Sorunlar'))+alan('Maddenin türü',sec('tur',[['metin','Yazı'],['tablo','Tablo']],f.tur))+(f.tur==='tablo'?alan('Sütun başlıkları (virgülle ayırın)',yazi('kolon',f.kolon,'Güzergâh, Sorun, Çözüm')):''));
 const b=S.model.tum.find(x=>x.kod===f.bolum)||S.model.tum[0];
 return alan('Bölüm',sec('bolum',S.model.tum.map(x=>[x.kod,bolumAdi(x)]),b.kod))+alan('Madde adı',yazi('ad',f.ad,'Örnek: Servis Araçları ile İlgili Sorunlar'))+alan('Yeri',sec('sonra',[['','Bölümün sonu'],['bas','Bölümün başı'],...b.maddeler.filter(m=>m.id!==f.id).map(m=>[m.id,`“${m.ad}” maddesinden sonra`])],f.sonra||''))+
  (f.id?'':alan('Türü',sec('tur',[['metin','Yazı'],['tablo','Tablo']],f.tur)))+(f.tur==='tablo'?alan('Sütun başlıkları (virgülle ayırın)',yazi('kolon',f.kolon,'Güzergâh, Sorun, Çözüm')):'');
}
function formKaydet(f){
 const L=cozucu().liste,ad=String(f.ad||'').trim(),kol=String(f.kolon||'').split(/[,|]/).map(x=>x.trim()).filter(Boolean).slice(0,8);
 if(!ad)return'Ad yazın.';if(f.tur==='tablo'&&!kol.length)return'En az bir sütun başlığı yazın.';
 const l=[],bolumler=L('bolum+'),maddeler=L('madde+'),ekle=(bolum,ad,sonra)=>{const id=yeniKimlik('m');l.push(['madde+',[...maddeler,{id,bolum,ad,tur:f.tur||'metin',kolon:kol.join('|'),sonra}]]);if(f.tur==='tablo')l.push([`tablo-${id}`,Array.from({length:3},()=>({ad:''}))])};
 if(f.is==='bolum'){
  if(f.id)l.push(['bolum+',bolumler.map(b=>b.id===f.id?{...b,ad}:b)]);
  else{const m=String(f.madde||'').trim();if(!m)return'İlk maddenin adını yazın.';const id=yeniKimlik('b');l.push(['bolum+',[...bolumler,{id,ad}]]);ekle(id,m,'');pencere.acik.add(id)}
 }else if(f.id)l.push(['madde+',maddeler.map(m=>m.id===f.id?{...m,ad,bolum:f.bolum,sonra:f.sonra||'',kolon:kol.join('|')}:m)]);
 else ekle(f.bolum,ad,f.sonra||'');
 if(f.is==='madde')pencere.acik.add(f.bolum);
 yazHepsi(l);return'';
}
function icerikPenceresi(){
 pencere?.kapat();const ov=document.createElement('div'),acik=new Set();let form=null;ov.className='ka-modal-backdrop';
 ov.innerHTML='<section class="ka-modal brf-ic-pencere" role="dialog" aria-modal="true" aria-label="Bölümleri düzenle"><div class="ka-modal__header"><div><h2 data-ic-baslik></h2><p class="ka-muted" data-ic-alt></p></div></div><div class="ka-modal__body ka-stack" data-ic-govde></div><div class="ka-modal__footer" data-ic-ayak></div></section>';
 document.body.appendChild(ov);const q=x=>ov.querySelector(x),g=q('[data-ic-govde]');
 const cizP=()=>{
  if(!kokBul()){kapat();return}
  if(form)return; /* yazılmakta olan form yenilenmez */
  const y=g.scrollTop;q('[data-ic-baslik]').textContent='Bölümleri düzenle';q('[data-ic-alt]').textContent='İşareti kaldırılanlar belgede ve çıktılarda yer almaz; yazılanlar silinmez. Numaralar, içindekiler ve sayfalar kendiliğinden yenilenir.';
  g.innerHTML=icerikListesi(acik);g.scrollTop=y;q('[data-ic-ayak]').innerHTML=`<button type="button" class="ka-btn ka-btn--secondary" data-ic="bolum">+ Yeni bölüm</button>${S.geri.length?'<button type="button" class="ka-btn ka-btn--ghost" data-ic="geri">Geri al</button>':''}<button type="button" class="ka-btn ka-btn--primary" data-ic="kapat">Tamam</button>`;
 };
 const formAc=f=>{form=f;q('[data-ic-baslik]').textContent=f.is==='bolum'?(f.id?'Bölüm adı':'Yeni bölüm'):f.id?'Maddeyi düzenle':'Yeni madde';q('[data-ic-alt]').textContent='';g.innerHTML=icerikFormu(f);q('[data-ic-ayak]').innerHTML='<button type="button" class="ka-btn ka-btn--secondary" data-ic="vazgec">Vazgeç</button><button type="button" class="ka-btn ka-btn--primary" data-ic="kaydet">Kaydet</button>'};
 const tus=e=>{if(e.key!=='Escape')return;if(form){form=null;cizP()}else kapat()},kapat=()=>{ov.remove();document.removeEventListener('keydown',tus);pencere=null};
 document.addEventListener('keydown',tus);
 g.addEventListener('toggle',e=>{const k=e.target.dataset?.icBolum;if(k)acik[e.target.open?'add':'delete'](k)},true);
 g.addEventListener('input',e=>{const k=e.target.dataset.f;if(form&&k)form[k]=e.target.value});
 g.addEventListener('change',e=>{
  const t=e.target;if(form){if(t.matches('select')){form[t.dataset.f]=t.value;if(t.dataset.f==='bolum')form.sonra='';formAc(form)}return}
  if(t.dataset.icSec)icerikAc(t.dataset.icSec,t.checked);
  else if(t.dataset.icKonu){yazHepsi(C.konuYaz(C.KONULAR.find(k=>k.id===t.dataset.icKonu),cozucu().liste,t.checked));ciz()}
 });
 ov.addEventListener('click',e=>{
  const b=e.target.closest('[data-ic]');if(!b){if(e.target===ov&&!form)kapat();return}
  const id=b.dataset.id,L=cozucu().liste,m=L('madde+').find(x=>x.id===id);
  switch(b.dataset.ic){
   case'kapat':kapat();break;case'vazgec':form=null;cizP();break;case'geri':geriAl();break;
   case'bolum':formAc({is:'bolum',tur:'metin'});break;
   case'bolum-ad':formAc({is:'bolum',id,ad:L('bolum+').find(x=>x.id===id)?.ad});break;
   case'madde':formAc({is:'madde',bolum:id,tur:'metin'});break;
   case'duzenle':if(m)formAc({is:'madde',...m,kolon:String(m.kolon||'').split('|').join(', ')});break;
   case'sil':yaz('madde+',L('madde+').filter(x=>x.id!==id));ciz();break;
   case'bolum-sil':yazHepsi([['bolum+',L('bolum+').filter(x=>x.id!==id)],['madde+',L('madde+').filter(x=>x.bolum!==id)]]);ciz();break;
   case'getir':yazHepsi(id.split(' ').map(a=>[`${a}-`,[]]));ciz();break;
   case'kaydet':{const h=formKaydet(form);if(h){global.toast?.(h);return}form=null;ciz()}
  }
 });
 pencere={ciz:cizP,kapat,acik};cizP();
}

/* ── özet ve sunum içeriği ── */
function ozetPenceresi(){
 pencere?.kapat();const ov=document.createElement('div');ov.className='ka-modal-backdrop';
 ov.innerHTML='<section class="ka-modal brf-ic-pencere" role="dialog" aria-modal="true" aria-label="Özet içeriği"><div class="ka-modal__header"><div><h2>Özet ve sunum içeriği</h2><p class="ka-muted">İşareti kaldırılanlar özette ve sunumda görünmez; tam dosya değişmez.</p></div></div><div class="ka-modal__body ka-stack" data-ic-govde></div><div class="ka-modal__footer"><button type="button" class="ka-btn ka-btn--primary" data-close>Tamam</button></div></section>';
 document.body.appendChild(ov);const g=ov.querySelector('[data-ic-govde]'),BAS={'':'Sayılar ve tablolar',tesis:'Bina',sorun:'Sorunlar',oneri:'Öneriler',basari:'Başarılar'};
 const cizP=()=>{
  if(!kokBul()){kapat();return}const y=g.scrollTop;
  g.innerHTML=Object.entries(BAS).map(([t,ad])=>{const l=S.ozet.secim.filter(x=>(x.tur||'')===t);return l.length?`<h3>${ad}</h3>${l.map(x=>`<div class="brf-ic-satir"><label><input type="checkbox" data-oz="${esc(x.id)}"${x.acik?' checked':''}${x.var?'':' disabled'}><span>${esc(x.ad)}${x.var?'':` <small class="ka-muted">— ${t==='sorun'?'yazılı sorun yok':'bilgi yok'}</small>`}</span></label>${x.elle?`<button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-oz-ilk="${esc(x.kaynak)}">Tam dosyadaki metne dön</button>`:''}</div>`).join('')}`:''}).join('');g.scrollTop=y;
 };
 const tus=e=>{if(e.key==='Escape')kapat()},kapat=()=>{ov.remove();document.removeEventListener('keydown',tus);pencere=null};document.addEventListener('keydown',tus);
 g.addEventListener('change',e=>{const id=e.target.dataset.oz;if(!id)return;const l=cozucu().liste('ozet-').filter(x=>x!==id);yaz('ozet-',e.target.checked?l:[...l,id]);ciz()});
 ov.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&'close' in b.dataset||e.target===ov)kapat();else if(b?.dataset.ozIlk){yaz(`ozet:${b.dataset.ozIlk}`,null);ciz()}});
 pencere={ciz:cizP,kapat,acik:new Set()};cizP();
}

/* ── kapak resmi ── */
const EN_BUYUK=600000; /* veritabanı belgesi 1 MB ile sınırlıdır; resim bu boyutun altına sıkıştırılır */
async function kapakYaz(resim){
 const D=global.DeviceData,kol=global.COL?.idariBilgiler,id=C.kapakKimligi(S.yil);if(!D?.set||!kol)throw new Error('Kayıt hazır değil; biraz sonra yeniden deneyin.');
 await D.set(TIP,kol,id,{tur:'brifing',yil:S.yil,resim,kaydeden:kullanici()},{merge:true});ciz();
 const ok=await ulastiMi(id);global.toast?.(resim?(ok?'Kapak resmi veritabanına kaydedildi.':'Kapak resmi cihaza kaydedildi; internet gelince gönderilecek.'):'Kapak resmi kaldırıldı.');
}
function resimAc(f){return new Promise((ok,no)=>{const u=URL.createObjectURL(f),im=new Image();im.onload=()=>{const k=Math.min(1,2400/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c)};im.onerror=()=>{URL.revokeObjectURL(u);no(new Error('Resim açılamadı. JPG, PNG ya da WEBP seçin.'))};im.src=u})}
/* Kaynağı kadraja çizer. g: {z:1–4, x,y: −1…1 (kenardan kenara)} */
function kadraj(c,src,g){const k=Math.max(c.width/src.width,c.height/src.height)*g.z,w=src.width*k,h=src.height*k,t=c.getContext('2d');t.fillStyle='white';t.fillRect(0,0,c.width,c.height);t.imageSmoothingQuality='high';t.drawImage(src,(c.width-w)/2*(1-g.x),(c.height-h)/2*(1-g.y),w,h);return{fx:(w-c.width)/2,fy:(h-c.height)/2}}
/* Resmi kapaktaki çerçeveye yerleştirme penceresi → JPEG data URL (vazgeçilirse '') */
async function resimYerlestir(f){
 const src=await resimAc(f),W=1520,Hy=Math.round(W*C.FOTO.h/C.FOTO.w);
 return new Promise(bitir=>{
  const ov=document.createElement('div');ov.className='ka-modal-backdrop';
  ov.innerHTML=`<section class="ka-modal" role="dialog" aria-modal="true" aria-label="Kapak resmi"><div class="ka-modal__header"><div><h2>Kapak resmi</h2><p class="ka-muted">Resmi sürükleyerek yerleştirin, kaydırıcıyla yakınlaştırın.</p></div></div><div class="ka-modal__body ka-stack"><canvas class="brf-kadraj" width="${W}" height="${Hy}"></canvas><label class="ka-field"><span class="ka-field__label">Yakınlaştır</span><input type="range" min="1" max="4" step="0.02" value="1"></label></div><div class="ka-modal__footer"><button class="ka-btn ka-btn--secondary" type="button" data-vazgec>Vazgeç</button><button class="ka-btn" type="button" data-tamam>Kapağa koy</button></div></section>`;
  document.body.appendChild(ov);const c=ov.querySelector('canvas'),g={z:1,x:0,y:0};let pay=kadraj(c,src,g),son=null;const sinir=v=>Math.max(-1,Math.min(1,v)),yeni=()=>{pay=kadraj(c,src,g)};
  const kapat=v=>{ov.remove();document.removeEventListener('keydown',tus);bitir(v)},tus=e=>{if(e.key==='Escape')kapat('')};document.addEventListener('keydown',tus);
  ov.querySelector('input').addEventListener('input',e=>{g.z=Number(e.target.value);yeni()});
  c.addEventListener('pointerdown',e=>{son=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId)});
  c.addEventListener('pointermove',e=>{if(!son)return;const k=c.width/c.clientWidth,dx=(e.clientX-son[0])*k,dy=(e.clientY-son[1])*k;son=[e.clientX,e.clientY];if(pay.fx>.5)g.x=sinir(g.x+dx/pay.fx);if(pay.fy>.5)g.y=sinir(g.y+dy/pay.fy);yeni()});
  for(const t of ['pointerup','pointercancel'])c.addEventListener(t,()=>{son=null});
  ov.querySelector('[data-vazgec]').onclick=()=>kapat('');
  ov.querySelector('[data-tamam]').onclick=()=>{let q=.86,v=c.toDataURL('image/jpeg',q);while(v.length>EN_BUYUK&&q>.35){q-=.08;v=c.toDataURL('image/jpeg',q)}kapat(v)};
 });
}

/* ── çıktı ── */
const resimBellek=new Map();
function tuval(src,w,h){return new Promise((ok,no)=>{const im=new Image();im.onload=()=>{try{const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);ok(c.toDataURL('image/png'))}catch(e){no(e)}};im.onerror=()=>no(new Error('Logo yüklenemedi.'));im.src=src})}
/* Yazdırma belgesi uygulamanın dosyalarına erişemez (Android): logolar küçültülüp belgeye gömülür. */
async function resimler(){
 const y={bayrak:['assets/brifing/bayrak.png',320,320],meb:['assets/brifing/meb.png',325,325],okul:[global.SchoolIdentity?.LOGO?.genel||'assets/logo.png',320,320],kapak:['data:image/svg+xml;charset=utf-8,'+encodeURIComponent(C.kapakSvg(false).replace('<svg ','<svg width="1140" height="1656" ')),1140,1656]},out={};
 for(const [ad,a] of Object.entries(y)){if(!resimBellek.has(ad))resimBellek.set(ad,await tuval(...a));out[ad]=resimBellek.get(ad)}
 return out;
}
const dosyaAdi=()=>`${GORUNUM[gorunum][1]} ${S.yil}`;
/* Açık alan varsa önce onu işler, sonra sayfaları güncel veriyle kurar. */
const acikAlaniIsle=()=>{const e=document.activeElement?.closest?.('.brf-kagit .brf-a');if(e)degistir(e.dataset.k,alanDegeri(e));clearTimeout(cizZaman)};
async function hazirla(){acikAlaniIsle();ciz();await kaydet({zorla:true});return resimler()}
/* Word kapağının arka planı: okul resmi ve üzerindeki süs tek görüntüde birleşir. */
async function kapakZemini(foto){
 const c=document.createElement('canvas');c.width=1520;c.height=2208;const k=c.width/190,t=c.getContext('2d'),F=C.FOTO;t.fillStyle='white';t.fillRect(0,0,c.width,c.height);
 const ac=s=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('Kapak resmi okunamadı.'));i.src=s});
 t.drawImage(await ac(foto),F.x*k,F.y*k,F.w*k,F.h*k);t.drawImage(await ac('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(C.kapakSvg(true).replace('<svg ',`<svg width="${c.width}" height="${c.height}" `))),0,0);
 return c.toDataURL('image/jpeg',.9);
}
async function wordIndir(kok){
 if(!global.WordBelge?.kaydet)await global.AppLoader?.loadScript?.('js/modules/word-belge.js?v=1');
 if(!global.BrifingWord)await global.AppLoader?.loadScript?.('js/modules/brifing-word.js?v=5');
 const r={...await resimler()},foto=kok.querySelector('.brf-kapak-foto')?.getAttribute('src');if(foto)r.kapak=await kapakZemini(foto);
 const blob=await global.BrifingWord.paketle(kok,r);await global.WordBelge.kaydet(blob,`${dosyaAdi()}.docx`);global.toast?.('Word belgesi hazırlandı.');
}
async function word(){await hazirla();const d=document.createElement('div');d.innerHTML=S.sayfalar.join('');await wordIndir(d)}
async function yazdir(){
 if(!global.ReportEngine?.printReport)throw new Error('Rapor motoru hazır değil.');
 const r=await hazirla();
 const stil=`<style>${['bayrak','meb','okul'].map(a=>`.ka-report .brf-sayfa .brf-g--${a}{background-image:url("${r[a]}")}`).join('')}@media screen{.ka-report .brf-sayfa{margin-bottom:6mm;outline:.3mm solid #ccc}}@media print{.ka-report .brf-slayt{margin-top:16mm}}</style>`;
 return global.ReportEngine.printReport(GORUNUM[gorunum][1],`<div class="brf-belge">${S.sayfalar.join('')}</div>`,{fileName:dosyaAdi(),yon:gorunum==='sunum'?'yatay':'dikey',logoGoster:false,tarihGoster:false,baslikGoster:false,okulAdi:' ',akis:false,kenarBosluk:10,ozellestirilebilir:false,sablon:false,extraHead:stil,
  word:gorunum==='sunum'?null:({html})=>wordIndir(new DOMParser().parseFromString(html,'text/html'))});
}

/* ── açılış ── */
const yeniDurum=()=>({yil:C.egitimYili(),belge:null,canli:null,ortam:null,esitlendi:false,model:null,alanlar:new Map(),sayfalar:[],geri:[],zoom:0,sig:1,kirli:false,ciziliyor:false});
function temizle(){menuKapat();pencere?.kapat();OZ.kapat();clearTimeout(otoZaman);unsubs.forEach(f=>{try{f()}catch(_){}});unsubs=[]}
let bekle=0;
function veriDegisti(){
 clearTimeout(bekle);bekle=setTimeout(()=>{
  const p=kokBul();if(!p){kaydet();temizle();return}
  if(p.contains(document.activeElement)&&document.activeElement.closest('.brf-a')){veriDegisti();return} /* yazarken sayfa yenilenmez */
  if(!S.kirli)belgeAl();ciz();
 },250);
}
function open(){
 temizle();gorunum='tam';S=yeniDurum();belgeAl();const ok=render();
 B.abonelik(EK).forEach(y=>{const u=global.AppStore?.subscribe?.(y,veriDegisti);if(u)unsubs.push(u)});
 const boyut=()=>{if(kokBul()){olcekUygula();menuYerlestir()}else menuKapat()},gizli=()=>{if(document.visibilityState==='hidden')kaydet()};
 global.addEventListener?.('resize',boyut);document.addEventListener('scroll',menuYerlestir,true);global.visualViewport?.addEventListener('resize',menuYerlestir);unsubs.push(()=>{document.removeEventListener('scroll',menuYerlestir,true);global.visualViewport?.removeEventListener('resize',menuYerlestir)});document.addEventListener('visibilitychange',gizli);unsubs.push(()=>global.removeEventListener?.('resize',boyut),()=>document.removeEventListener('visibilitychange',gizli));
 /* Kayıtlı dosya önce veritabanından çekilir; kendiliğinden kayıt ancak ondan sonra başlar (başka cihazdaki kaydın üzerine yazılmasın). */
 B.hazirla(EK).then(async()=>{if(!navigator.onLine)return;await global.SyncEngine?.pull?.([TIP],{force:true});if(S){S.esitlendi=true;veriDegisti()}}).catch(e=>console.warn('[Brifing]',e?.message||e));
 return ok;
}
global.BrifingModule={open,render,ciz,kaydet,yazdir,word,durum:()=>S};
})(window);
