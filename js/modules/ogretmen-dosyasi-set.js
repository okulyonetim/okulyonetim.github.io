/* Koruk Asistan — Öğretmen Dosyası › Kapak ve Ayraç Seti
 * Kapak, içindekiler, bölüm ayraçları, kes-katla sekmeler ve evrak listesi (A4). Bölümler ve alt maddeler tek tek seçilir, eklenir, adı değiştirilir, silinir.
 * Okul adı ve logosu seçilen öğretmenin okuluna göre gelir. Ayarlar hesabın tercih belgesinde (KaPrefs → oy_kullaniciTercihleri/{uid}, alan: odSet) tutulur.
 */
(function(global){
'use strict';
if(global.OgretmenDosyasiSet)return;

const ALAN='odSet';
const KVKK='Bu bölüm kişisel veri içerir: kilitli dolapta saklayın, fotoğrafını çekip paylaşmayın (6698 sayılı KVKK).';
/* [ad, alt maddeler, kapalı gelir, kişisel veri] */
const VARSAYILAN=[
 ['Öğretmen Bilgileri','Özgeçmiş ve iletişim bilgileri|Atama ve göreve başlama yazıları|Hizmet cetveli'],
 ['Mevzuat','İlgili yönetmelikler|Öğretmenlik meslek kanunu|Genelge ve yönergeler',1],
 ['Ders Programı ve Görevler','Haftalık ders programı|Nöbet çizelgesi|Kurul, komisyon ve ekip görevleri'],
 ['Okul ve Çevre İncelemesi','Okul tanıtım bilgileri|Çevre inceleme raporu'],
 ['Öğrenci Bilgileri','Sınıf / şube listesi|Oturma planı|Öğrenci tanıma formları|Özel durumu olan öğrenciler',0,1],
 ['Öğrenci Görüşme Evrakları','Görüşme kayıt formları|Görüşme sonuç notları',1,1],
 ['Veli İletişim Bilgileri','Veli iletişim listesi|Acil durumda aranacak kişiler|Veli bilgilendirme kayıtları',0,1],
 ['KVKK ve İzin Belgeleri','Aydınlatma metni|Açık rıza onayları|Fotoğraf ve video izinleri|Gezi izin dilekçeleri',0,1],
 ['Yıllık Planlar','Ders yıllık planları|Sınıf rehberlik yıllık planı|Kulüp yıllık çalışma planı'],
 ['Günlük ve Haftalık Planlar','Günlük ders planları|Haftalık plan özetleri'],
 ['Zümre Öğretmenler Kurulu','Sene başı zümre tutanağı|2. dönem başı zümre tutanağı|Sene sonu zümre tutanağı'],
 ['Şube Öğretmenler Kurulu','Şube öğretmenler kurulu tutanakları|Alınan kararların takibi'],
 ['Öğretmenler Kurulu','Sene başı kurul tutanağı|Dönem sonu kurul tutanağı|Sene sonu kurul tutanağı'],
 ['Ölçme ve Değerlendirme','Sınav soruları ve cevap anahtarları|Sınav analizleri|Proje ve performans ölçekleri|Ortak sınav sonuçları'],
 ['Ortak Sınav Takvimi','Ortak sınav tarihleri|Sınav görev çizelgesi'],
 ['1. Dönem 1. Yazılı','Sorular ve cevap anahtarı|Sınav analizi|Not çizelgesi'],
 ['1. Dönem 2. Yazılı','Sorular ve cevap anahtarı|Sınav analizi|Not çizelgesi'],
 ['2. Dönem 1. Yazılı','Sorular ve cevap anahtarı|Sınav analizi|Not çizelgesi'],
 ['2. Dönem 2. Yazılı','Sorular ve cevap anahtarı|Sınav analizi|Not çizelgesi'],
 ['Dinleme ve Konuşma Sınavları','Uygulama planı|Dereceli puanlama anahtarı|Sınav sonuçları'],
 ['Sınıf Rehberlik','Öğrenci gözlem kayıtları|Yönlendirme formları|Dönem sonu rehberlik raporu'],
 ['Veli Toplantıları ve Görüşmeler','Veli toplantı tutanakları|Veli görüşme formları|Ev ziyareti kayıtları'],
 ['Sosyal Kulüp','Kulüp toplantı tutanakları|Kulüp etkinlik raporları|Yıl sonu kulüp raporu'],
 ['Kitap Okuma','Okuma listesi|Okuma takip çizelgesi'],
 ['Dilimizin Zenginlikleri','Etkinlik planı|Etkinlik raporları',1],
 ['Toplum Hizmeti ve Sosyal Sorumluluk','Etkinlik planı|Etkinlik raporları ve fotoğraflar'],
 ['BEP ve Kaynaştırma','BEP geliştirme birimi kararları|Bireyselleştirilmiş eğitim planları|İlerleme raporları',0,1],
 ['Belirli Gün ve Haftalar','Yıllık belirli gün ve haftalar çizelgesi|Etkinlik raporları'],
 ['Gezi Evrakları','Gezi planı ve onayı|Veli izin belgeleri|Gezi raporu',1],
 ['Ders Dışı Egzersiz Çalışmaları','Egzersiz planı|Öğrenci listesi ve yoklama|Egzersiz raporları',1],
 ['DYK Evrakları','Kurs planı|Öğrenci listesi ve yoklama|Kurs sonu raporu',1],
 ['Projeler','Okul projeleri|eTwinning / TÜBİTAK çalışmaları|Proje raporları'],
 ['Hizmet İçi Eğitim','Katılım belgeleri|Mesleki çalışma dönemi raporları'],
 ['Resmî Yazılar ve Tebliğler','Tebliğ-tebellüğ belgeleri|Genelge ve duyurular'],
 ['Yıl Sonu Evrakları','Yıl sonu raporları|Teslim edilen evrak listesi',1],
 ['Diğer','Tutanaklar|Diğer belgeler']
];
/* ana: başlık ve çizgi · acik: kutu zemini · vurgu: beyazda okunur koyu ton · dolgu: sekme ve salkım (üstüne koyu yazı) */
const TEMALAR={
 yesil:{ad:'Yeşil ve altın',ana:'#12463f',acik:'#e9f2ef',vurgu:'#8a5f0f',dolgu:'#f4c95d'},
 lacivert:{ad:'Lacivert',ana:'#1b3a6b',acik:'#eaf0f9',vurgu:'#96501a',dolgu:'#ffd08a'},
 bordo:{ad:'Bordo',ana:'#6e1f33',acik:'#f8ecee',vurgu:'#7a5a12',dolgu:'#f0d27a'},
 mor:{ad:'Mor',ana:'#44307a',acik:'#f0edf9',vurgu:'#1d6b66',dolgu:'#a9e3d9'},
 siyah:{ad:'Siyah beyaz (mürekkep tasarrufu)',ana:'#222222',acik:'#f1f1f1',vurgu:'#444444',dolgu:'#d9d9d9'}
};
const SECENEK={
 tema:Object.entries(TEMALAR).map(([k,v])=>[k,v.ad]),
 yazi:[['inter','Düz (Inter)'],['carlito','Yumuşak (Carlito)']],
 cerceve:[['asma','Asma yaprağı ve koruk'],['cizgi','Sade çizgi'],['yok','Çerçevesiz']],
 cizim:[['asma','Filizlenen kitap'],['kitap','Açık kitap'],['yok','Çizim yok']],
 logo:[['okul','Okul logosu'],['meb','MEB amblemi']]
};
const SAYFALAR=[['kapak','Kapak'],['icindekiler','İçindekiler'],['ayrac','Bölüm ayraçları'],['sekme','Bölüm sekmeleri (kes-katla)'],['liste','Evrak listesi'],['evrak','Ayraçlarda alt maddeler olsun'],['not','Ayraçlarda not satırları olsun']];
const SLOGAN='Emekle olgunlaşan, bilgiyle büyüyen nesiller';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr=t=>{const v=global.AppStore?.data?.(t);return Array.isArray(v)?v:[]};
const user=()=>global.AKTIF_KULLANICI||global.AppStore?.get?.('session.user')||{};
const yeniId=()=>`x${Date.now().toString(36)}${Math.random().toString(36).slice(2,6)}`;
const parcala=(l,n)=>{const o=[];for(let i=0;i<l.length;i+=n)o.push(l.slice(i,i+n));return o};

/* ── durum ── */
function varsayilan(){
 return{t:0,
  bolumler:VARSAYILAN.map(([ad,m,kapali,kvkk],i)=>({id:`b${i+1}`,ad,acik:!kapali,kvkk:!!kvkk,maddeler:m.split('|').map((a,j)=>({id:`b${i+1}m${j+1}`,ad:a,acik:true}))})),
  sayfa:{kapak:true,icindekiler:true,ayrac:true,sekme:true,liste:true,evrak:true,not:true},
  gorunum:{tema:'yesil',yazi:'inter',cerceve:'asma',cizim:'asma',logo:'okul',slogan:SLOGAN},
  kisi:{}};
}
const metin=(v,n=120)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n);
function temizle(x){
 const v=varsayilan();if(!x||typeof x!=='object')return v;
 const bolumler=Array.isArray(x.bolumler)?x.bolumler.filter(b=>b&&b.id).map(b=>({id:String(b.id),ad:metin(b.ad),acik:!!b.acik,kvkk:!!b.kvkk,
  maddeler:(Array.isArray(b.maddeler)?b.maddeler:[]).filter(m=>m&&m.id).map(m=>({id:String(m.id),ad:metin(m.ad),acik:!!m.acik}))})):v.bolumler;
 const gorunum={...v.gorunum,...(x.gorunum||{})};
 for(const [k,l] of Object.entries(SECENEK))if(!l.some(s=>s[0]===gorunum[k]))gorunum[k]=v.gorunum[k];
 gorunum.slogan=metin(gorunum.slogan,90);
 return{t:Number(x.t)||0,bolumler,sayfa:{...v.sayfa,...(x.sayfa||{})},gorunum,kisi:x.kisi&&typeof x.kisi==='object'?x.kisi:{}};
}
const S={durum:null,ogretmen:'',acik:new Set(),duzen:'',mesgul:false};
let pushT=0,offPrefs=null,yenile=()=>{},bagli=false;
const oku=j=>{try{return temizle(JSON.parse(j||'null'))}catch(_){return varsayilan()}};
function kaydet(){
 S.durum.t=Date.now();const j=JSON.stringify(S.durum);global.KaPrefs?.set?.(ALAN,j);
 clearTimeout(pushT);pushT=setTimeout(()=>{global.KaPrefs?.remoteSet?.({[ALAN]:JSON.stringify(S.durum)})},700);
}
/* Cihazlar arası: son kaydedilen geçerlidir. */
function uzakGeldi(x){
 const j=x?.[ALAN];if(!j)return;
 const r=oku(j);
 if(r.t>S.durum.t){S.durum=r;global.KaPrefs?.set?.(ALAN,JSON.stringify(r));yenile()}
}

/* ── kişi ve okul ── */
const adSoyad=t=>t?`${t.ad||''} ${t.soyad||''}`.replace(/\s+/g,' ').trim()||String(t.adSoyad||'').trim():'';
function kendiId(){const u=user();const l=arr('ogretmenler');return String(u.bagliOgretmenId||u.ogretmenId||l.find(x=>u.uid&&(x.uid===u.uid||x.hesapUid===u.uid))?.id||'')}
const idareci=()=>user().admin===true||/müdür/i.test(user().unvan||'');
function kisi(){
 const id=(idareci()&&S.ogretmen)||kendiId(),t=arr('ogretmenler').find(x=>String(x.id)===id)||null,u=user(),C=global.OgretmenDosyasiCore,el=S.durum.kisi[id||'ben']||{};
 const sinif=arr('siniflar').find(c=>id&&String(c.sinifOgretmeniId||c.ogretmenId||'')===id);
 const ham={ad:adSoyad(t)||String(u.adSoyad||u.ad||u.displayName||'').trim(),brans:C?.bransMetni?.(t?.unvan||u.unvan,t?.brans||u.brans)||t?.brans||'',sinif:String(sinif?.ad||sinif?.sinifAdi||'')};
 const ctx=id?{ogretmenId:id}:undefined,I=global.SchoolIdentity;
 return{id,anahtar:id||'ben',
  ad:el.ad??(C?.imzaAd?.(ham.ad)||ham.ad),brans:el.brans??ham.brans,sinif:el.sinif??ham.sinif,
  okul:String(I?.okulAdi?.(ctx)||'').trim(),logo:I?.logo?.(ctx)||'assets/logo.png',yil:S.yil||''};
}

/* ── sayfa çizimleri (mm ölçülü, 190 × 275) ── */
const yaprak=(x,y,s,r,c)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 0C-4-10-20-8-18-20C-30-22-28-36-16-36C-20-50-4-54 0-42C4-54 20-50 16-36C28-36 30-22 18-20C20-8 4-10 0 0Z" fill="${c}"/><path d="M0 2V-34M0-18L-12-28M0-18L12-28" stroke="#fff" stroke-width="1.4" fill="none"/></g>`;
const salkim=(x,y,s,T)=>`<g transform="translate(${x} ${y}) scale(${s})">${[[-12,0],[0,0],[12,0],[-6,11],[6,11],[0,22]].map(([a,b])=>`<circle cx="${a}" cy="${b}" r="6.6" fill="${T.dolgu}" stroke="${T.vurgu}" stroke-width="1.2"/>`).join('')}</g>`;
const kose=(T,don)=>`<g transform="${don}"><g transform="scale(.27)"><path d="M0 120C6 60 26 20 120 0" stroke="${T.ana}" stroke-width="2.4" fill="none"/><path d="M34 40c14-4 22 8 14 14s-14-6-4-8" stroke="${T.vurgu}" stroke-width="1.4" fill="none"/>${yaprak(12,68,.8,35,T.ana)}${yaprak(76,14,.95,150,T.ana)}${yaprak(112,3,.55,95,T.vurgu)}${salkim(30,42,1,T)}</g></g>`;
function cerceve(G,T){
 if(G.cerceve==='yok')return'';
 return`<svg class="ods-cerceve" viewBox="0 0 190 275" preserveAspectRatio="none"><rect x="3" y="3" width="184" height="269" rx="5" fill="none" stroke="${T.ana}" stroke-width=".6"/><rect x="5" y="5" width="180" height="265" rx="3.5" fill="none" stroke="${T.dolgu}" stroke-width=".35"/>${G.cerceve==='asma'?kose(T,'translate(.5 .5)')+kose(T,'translate(189.5 274.5) rotate(180)'):''}</svg>`;
}
function cizim(G,T){
 if(G.cizim==='yok')return'';
 const kitap=`<path d="M150 150C110 128 60 128 30 142V172C60 158 110 158 150 180C190 158 240 158 270 172V142C240 128 190 128 150 150ZM150 150V180" fill="#fff" stroke="${T.ana}" stroke-width="3" stroke-linejoin="round"/>`;
 const filiz=G.cizim==='asma'?`<path d="M150 148V66" stroke="${T.ana}" stroke-width="3"/>${yaprak(150,108,1.05,-55,T.ana)}${yaprak(150,94,1.2,50,T.ana)}${yaprak(150,70,1,0,T.vurgu)}${salkim(188,112,1.1,T)}`:'';
 return`<svg class="ods-cizim" viewBox="0 ${G.cizim==='asma'?0:115} 300 ${G.cizim==='asma'?190:75}">${kitap}${filiz}</svg>`;
}
const sayfa=(icerik,G,T,cerceveli=true)=>`<section class="ods-s">${cerceveli?cerceve(G,T):''}<div class="ods-i">${icerik}</div></section>`;
const bas=(k,logo)=>`<header class="ods-bas"><img src="${logo}" alt=""><div><b>${esc(k.okul)}</b><span>${esc([k.yil,k.ad].filter(Boolean).join(' · '))}</span></div></header>`;
const bos='……………………………';

/* Sete girecek bölümler (seçili olanlar, sırayla numaralanır). */
const secili=d=>d.bolumler.filter(b=>b.acik&&b.ad).map((b,i)=>({no:i+1,ad:b.ad,kvkk:b.kvkk,maddeler:b.maddeler.filter(m=>m.acik&&m.ad).map(m=>m.ad)}));

/* Evrak listesi: satır sayısına göre iki sütuna ve sayfalara bölünür (uzun ad iki satır sayılır). */
function listeSayfalari(l){
 const SUTUN=44,boy=(t,n)=>Math.max(1,Math.ceil(t.length/n)),sutunlar=[[]];let dolu=0;
 for(const b of l){
  const satirlar=[{t:`${b.no}. ${b.ad}`,bas:true,h:boy(b.ad,36)+.4},...b.maddeler.map(m=>({t:m,h:boy(m,44)}))];
  satirlar.forEach((s,i)=>{const gerek=s.bas&&satirlar[1]?s.h+satirlar[1].h:s.h;
   if(dolu+gerek>SUTUN&&dolu){sutunlar.push([]);dolu=0}
   sutunlar.at(-1).push(s);dolu+=s.h});
 }
 return parcala(sutunlar,2);
}

/* veri: {d: durum, k: kişi, logo: <img src>} → sayfa HTML'leri */
function sayfalar({d,k,logo}){
 const G=d.gorunum,T=TEMALAR[G.tema],l=secili(d),o=[],slogan=esc(G.slogan);
 if(d.sayfa.kapak)o.push(sayfa(`<div class="ods-kapak"><img class="ods-logo" src="${logo}" alt=""><p class="ods-tc">T.C.<br>MİLLÎ EĞİTİM BAKANLIĞI<br><b>${esc(k.okul)}</b></p><h1>ÖĞRETMEN<br><em>DOSYASI</em></h1><div class="ods-yil">${esc(k.yil)} EĞİTİM ÖĞRETİM YILI</div><dl>${[['Öğretmen',k.ad],['Branş',k.brans],['Sınıf / Şube',k.sinif]].map(([a,v])=>`<div><dt>${a}</dt><dd>${esc(v||bos)}</dd></div>`).join('')}</dl>${cizim(G,T)}<p class="ods-slogan">${slogan}</p></div>`,G,T));
 if(d.sayfa.icindekiler)parcala(l,36).forEach(p=>o.push(sayfa(`${bas(k,logo)}<h2>İçindekiler</h2><ol class="ods-toc" style="grid-template-rows:repeat(${Math.max(11,Math.ceil(p.length/2))},${p.length>22?'11mm':'15mm'})">${p.map(b=>`<li><i>${b.no}</i><span>${esc(b.ad)}</span></li>`).join('')}</ol>`,G,T)));
 if(d.sayfa.ayrac)l.forEach(b=>{
  const m=d.sayfa.evrak?b.maddeler:[];
  (m.length?parcala(m,14):[[]]).forEach((p,i,hepsi)=>{
   const bosSatir=d.sayfa.evrak&&i===hepsi.length-1&&p.length<13?2:0,notlar=d.sayfa.not&&p.length<=11;
   o.push(sayfa(`${bas(k,logo)}<div class="ods-sekme" style="top:${32+((b.no-1)%14)*15}mm">${b.no}</div><div class="ods-ayrac"><div class="ods-no">${b.no}. BÖLÜM</div><h3>${esc(b.ad)}</h3><svg class="ods-ara" viewBox="0 0 200 40"><path d="M10 20H70M130 20H190" stroke="${T.vurgu}" stroke-width="1.5"/>${salkim(100,8,.85,T)}</svg>${p.length||bosSatir?`<div class="ods-kutu"><small>BU BÖLÜMDE</small>${p.map(x=>`<div><u></u><span>${esc(x)}</span></div>`).join('')}${'<div><u></u><s></s></div>'.repeat(bosSatir)}</div>`:''}${b.kvkk?`<p class="ods-kvkk">${KVKK}</p>`:''}${notlar?`<div class="ods-not"><small>NOTLAR</small>${'<hr>'.repeat(p.length>8?2:4)}</div>`:''}</div><footer class="ods-alt"><span>${slogan}</span><b>${b.no} / ${l.length}</b></footer>`,G,T));
  });
 });
 if(d.sayfa.sekme)parcala(l,24).forEach(p=>o.push(sayfa(`<p class="ods-acikla"><b>Bölüm sekmeleri:</b> kesik çizgiden kesin, ortadan katlayıp ayracın kenarına yapıştırın.</p><div class="ods-sekmeler">${p.map(b=>{const s=`<i>${b.no}</i><span>${esc(b.ad)}</span>`;return`<div><p>${s}</p><p class="ters">${s}</p></div>`}).join('')}</div>`,G,T,false)));
 if(d.sayfa.liste)listeSayfalari(l).forEach(p=>o.push(sayfa(`${bas(k,logo)}<h2>Evrak Listesi</h2><div class="ods-liste">${p.map(s=>`<div>${s.map(x=>x.bas?`<h4>${esc(x.t)}</h4>`:`<p><u></u><span>${esc(x.t)}</span></p>`).join('')}</div>`).join('')}</div>`,G,T)));
 return o;
}
function stil(d){
 const T=TEMALAR[d.gorunum.tema],yazi=d.gorunum.yazi==='carlito'?'OdsCarlito':'OdsInter',P='.ka-report .ods';
 return`${P}{font-family:${yazi},sans-serif;color:#1d2b28;line-height:1.35}
${P} *{box-sizing:border-box;margin:0;padding:0}
${P} h1,${P} h2,${P} h3,${P} h4{font-family:inherit}
${P}-s{position:relative;width:190mm;height:275mm;overflow:hidden;background:#fff;break-after:page;page-break-after:always}
${P}-s:last-child{break-after:auto;page-break-after:auto}
${P}-cerceve{position:absolute;left:0;top:0;width:190mm;height:275mm}
${P}-i{position:relative;width:190mm;height:275mm}
${P}-kapak{display:flex;flex-direction:column;align-items:center;text-align:center;padding:17mm 18mm 0}
${P}-logo{width:30mm;height:30mm;object-fit:contain}
${P}-tc{margin-top:4mm!important;font-size:11pt;line-height:1.6;letter-spacing:.06em}
${P}-tc b{font-size:14pt;color:${T.ana}}
${P} h1{margin-top:9mm!important;font-size:46pt;font-weight:800;line-height:1.05;color:${T.ana}}
${P} h1 em{font-style:normal;color:${T.vurgu}}
${P}-yil{margin-top:6mm!important;border-radius:20mm;background:${T.ana};color:#fff;padding:2.6mm 7mm!important;font-weight:700;letter-spacing:.12em;font-size:10pt}
${P} dl{width:132mm;margin:8mm 0 7mm!important;text-align:left;font-size:13pt}
${P} dl div{display:flex;border-bottom:.3mm solid #cfdcd8;padding:3.4mm 4mm!important}
${P} dt{width:40mm;flex:none;color:${T.ana};font-weight:700}
${P}-cizim{width:74mm;height:auto;display:block}
${P}-slogan{margin-top:4mm!important;color:${T.ana};font-style:italic;font-weight:600;font-size:11pt}
${P}-bas{position:absolute;left:34mm;top:15mm;right:16mm;display:flex;gap:3.5mm;align-items:center;font-size:9.5pt}
${P}-bas img{width:12mm;height:12mm;object-fit:contain;flex:none}
${P}-bas b{display:block;color:${T.ana};font-size:11pt}
${P}-bas span{color:#5b6b67}
${P} h2{position:absolute;left:0;right:0;top:35mm;text-align:center;font-size:26pt;font-weight:800;color:${T.ana}}
${P}-toc{position:absolute;left:18mm;right:18mm;top:54mm;display:grid;grid-template-columns:1fr 1fr;grid-auto-flow:column;column-gap:6mm;list-style:none}
${P}-toc li{display:flex;align-items:center;gap:3mm;border-bottom:.3mm dashed #b9ccc6;font-size:10.5pt;font-weight:600;min-width:0;list-style:none}
${P} i{font-style:normal;flex:none;width:7.5mm;height:7.5mm;border-radius:50%;background:${T.ana};color:#fff;display:flex;align-items:center;justify-content:center;font-size:9pt;font-weight:800}
${P}-sekme{position:absolute;right:0;width:11mm;height:13mm;background:${T.dolgu};color:#1d2b28;border-radius:3.5mm 0 0 3.5mm;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14pt}
${P}-ayrac{display:flex;flex-direction:column;align-items:center;padding-top:40mm!important}
${P}-no{border:.4mm solid ${T.vurgu};color:${T.vurgu};border-radius:20mm;padding:2mm 6mm!important;font-weight:800;letter-spacing:.25em;font-size:10pt}
${P} h3{margin-top:5mm!important;max-width:150mm;text-align:center;font-size:30pt;line-height:1.15;font-weight:800;color:${T.ana}}
${P}-ara{width:50mm;height:10mm;margin-top:2mm!important}
${P}-kutu{width:136mm;margin-top:4mm!important;background:${T.acik};border-radius:4mm;padding:4mm 6mm!important}
${P} small{display:block;font-size:8.5pt;font-weight:800;letter-spacing:.2em;color:${T.ana}}
${P}-kutu div{display:flex;align-items:center;gap:3mm;min-height:8.4mm;border-bottom:.2mm solid #cfdcd8;font-size:11pt;font-weight:600}
${P}-kutu div:last-child{border-bottom:0}
${P} u{display:block;flex:none;width:4mm;height:4mm;border:.45mm solid ${T.ana};border-radius:1mm;background:#fff;text-decoration:none}
${P} s{flex:1;height:5mm;border-bottom:.3mm solid #93aaa3;text-decoration:none}
${P}-kvkk{width:136mm;margin-top:3mm!important;text-align:center;color:${T.vurgu};font-size:9pt;font-weight:700}
${P}-not{width:136mm;margin-top:6mm!important}
${P} hr{border:0;border-top:.35mm dotted #aab9b5;margin-top:8mm!important;height:0}
${P}-alt{position:absolute;left:18mm;right:42mm;bottom:15mm;display:flex;justify-content:space-between;gap:4mm;font-size:9.5pt;color:${T.ana};font-style:italic;font-weight:600}
${P}-alt b{font-style:normal;color:#5b6b67}
${P}-acikla{text-align:center;font-size:9.5pt;padding:4mm 0!important}
${P}-sekmeler{display:grid;grid-template-columns:repeat(3,62mm);width:186mm;margin:0 auto!important;border-top:.3mm dashed #888;border-left:0}
${P}-sekmeler>div{height:32mm;border-right:.3mm dashed #888;border-bottom:.3mm dashed #888;padding:1.5mm!important}
${P}-sekmeler>div:nth-child(3n+1){border-left:.3mm dashed #888}
${P}-sekmeler p{display:flex;align-items:center;gap:2mm;height:14.3mm;overflow:hidden;background:${T.acik};padding:0 2mm!important;font-size:9pt;font-weight:700}
${P}-sekmeler p+p{border-top:.3mm solid ${T.ana}}
${P}-sekmeler .ters{transform:rotate(180deg)}
${P}-liste{position:absolute;left:18mm;right:18mm;top:54mm;display:grid;grid-template-columns:1fr 1fr;column-gap:8mm;align-items:start}
${P}-liste h4{font-size:10pt;color:${T.ana};font-weight:800;padding:2mm 0 .6mm!important;line-height:4.2mm}
${P}-liste p{display:flex;gap:2mm;font-size:9pt;line-height:4.2mm}
${P}-liste u{width:3mm;height:3mm;margin-top:.5mm!important}
@media screen{.ka-report .ods-s{margin-bottom:6mm;outline:.3mm solid #ccc}}`;
}

/* ── yazdırma: resim ve yazı tipleri belgeye gömülür (Android yazdırma belgesi uygulama dosyalarına erişemez) ── */
async function dataUrl(yol,tur){
 const r=await global.fetch(yol);if(!r.ok)throw new Error(`Dosya alınamadı: ${yol}`);
 const b=await r.blob();
 return new Promise((ok,no)=>{const f=new global.FileReader();f.onload=()=>ok(tur?String(f.result).replace(/^data:[^;,]*/,`data:${tur}`):String(f.result));f.onerror=no;f.readAsDataURL(b)});
}
async function yaziTipleri(yazi){
 const l=yazi==='carlito'
  ?[['OdsCarlito','400','assets/fonts/carlito-regular.woff2'],['OdsCarlito','700 900','assets/fonts/carlito-bold.woff2']]
  :[['OdsInter','100 900','assets/fonts/inter-latin-wght-normal.woff2','U+0000-00FF,U+0131,U+2000-206F'],['OdsInter','100 900','assets/fonts/inter-latin-ext-wght-normal.woff2','U+0100-02AF,U+1E00-1EFF']];
 try{return(await Promise.all(l.map(async([ad,w,u,ar])=>`@font-face{font-family:${ad};font-weight:${w};src:url(${await dataUrl(u,'font/woff2')}) format("woff2")${ar?`;unicode-range:${ar}`:''}}`))).join('')}
 catch(e){console.warn('[Dosya seti/yazı]',e?.message||e);return''}
}
async function yazdir(){
 if(!global.ReportEngine?.printReport)throw new Error('Rapor motoru hazır değil.');
 const d=S.durum,k=kisi(),logo=await dataUrl(d.gorunum.logo==='meb'?'assets/brifing/meb.png':k.logo);
 const l=sayfalar({d,k,logo});
 if(!l.length)throw new Error('Sete girecek sayfa seçilmedi.');
 const dosyaAdi=`Öğretmen Dosyası Seti ${k.ad} ${k.yil}`.replace(/\s+/g,' ').trim();
 return global.ReportEngine.printReport('Öğretmen Dosyası',`<div class="ods">${l.join('')}</div>`,{fileName:dosyaAdi,yon:'dikey',logoGoster:false,tarihGoster:false,baslikGoster:false,okulAdi:' ',akis:false,kenarBosluk:10,ozellestirilebilir:false,sablon:false,extraHead:`<style>${await yaziTipleri(d.gorunum.yazi)}${stil(d)}</style>`});
}

/* ── ayar ekranı ── */
const kutu=(attr,acik,ad)=>`<input type="checkbox" ${attr} ${acik?'checked':''} aria-label="${esc(ad)}">`;
const alan=(etiket,ic)=>`<label class="ka-field"><span class="ka-field__label">${etiket}</span>${ic}</label>`;
const sec=(ad,etiket,deger)=>alan(etiket,`<select class="ka-input" data-ods-gorunum="${ad}">${SECENEK[ad].map(([v,t])=>`<option value="${v}" ${v===deger?'selected':''}>${esc(t)}</option>`).join('')}</select>`);
const dugme=(ey,ic,ad,ek='')=>`<button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-ods="${ey}" ${ek} aria-label="${esc(ad)}" title="${esc(ad)}">${ic}</button>`;
function maddeSatiri(b,m){
 const ids=`data-b="${esc(b.id)}" data-m="${esc(m.id)}"`;
 if(S.duzen===m.id)return`<li class="ka-ods-row"><input class="ka-input" data-ods-ad ${ids} value="${esc(m.ad)}" maxlength="120">${dugme('bitti','✓','Kaydet')}</li>`;
 return`<li class="ka-ods-row"><label>${kutu(`data-ods-madde ${ids}`,m.acik,m.ad)}<span>${esc(m.ad)}</span></label>${dugme('duzen','✎',`${m.ad}: adı değiştir`,`data-m="${esc(m.id)}"`)}${dugme('madde-sil','🗑',`${m.ad}: sil`,ids)}</li>`;
}
function bolumHtml(b,i){
 const acik=S.acik.has(b.id),ids=`data-b="${esc(b.id)}"`,n=b.maddeler.filter(m=>m.acik).length;
 return`<li class="ka-ods-bolum" data-acik="${b.acik?1:0}"><div class="ka-ods-bas">${kutu(`data-ods-bolum ${ids}`,b.acik,`${b.ad} bölümü sete girsin`)}<button type="button" data-ods="ac" ${ids} aria-expanded="${acik}"><b>${i+1}</b><span>${esc(b.ad||'Adsız bölüm')}</span><small>${n}/${b.maddeler.length}</small><i aria-hidden="true">${acik?'▴':'▾'}</i></button></div>${acik?`<div class="ka-ods-ic">${alan('Bölüm adı',`<input class="ka-input" data-ods-bolum-ad ${ids} value="${esc(b.ad)}" maxlength="80">`)}<ul>${b.maddeler.map(m=>maddeSatiri(b,m)).join('')}</ul><form class="ka-ods-ekle" data-ods-ekle ${ids}><input class="ka-input" name="ad" maxlength="120" placeholder="Yeni alt madde" aria-label="Yeni alt madde" autocomplete="off" required><button type="submit" class="ka-btn ka-btn--secondary ka-btn--sm">Ekle</button></form><label class="ka-ods-secim">${kutu(`data-ods-kvkk ${ids}`,b.kvkk,'Kişisel veri uyarısı')}<span>Kişisel veri uyarısı</span></label><div>${dugme('bolum-sil','Bölümü sil','Bölümü sil',ids)}</div></div>`:''}</li>`;
}
function html(yil){
 S.yil=String(yil||'').replace('-',' – ');
 const d=S.durum,k=kisi(),G=d.gorunum,n=d.bolumler.filter(b=>b.acik).length;
 const ogretmenler=idareci()?arr('ogretmenler').map(t=>[String(t.id),adSoyad(t)]).filter(x=>x[1]).sort((a,b)=>a[1].localeCompare(b[1],'tr')):[];
 const kisiAlani=(a,e)=>alan(e,`<input class="ka-input" data-ods-kisi="${a}" value="${esc(k[a])}" maxlength="80">`);
 const yazdirDugmesi=`<button type="button" class="ka-btn ka-btn--primary" data-ods="yazdir" ${S.mesgul?'disabled':''}>${S.mesgul?'Hazırlanıyor…':'Önizle ve yazdır / PDF'}</button>`;
 return`<div class="ka-ods" data-ods-page>
${yazdirDugmesi}
<article class="ka-card"><div class="ka-card__body ka-ods-form">
${ogretmenler.length?alan('Kimin dosyası?',`<select class="ka-input" data-ods-ogretmen>${ogretmenler.map(([id,ad])=>`<option value="${esc(id)}" ${id===k.id?'selected':''}>${esc(ad)}</option>`).join('')}</select>`):''}
${kisiAlani('ad','Öğretmen')}${kisiAlani('brans','Branş')}${kisiAlani('sinif','Sınıf / Şube')}
<p>${esc(k.okul||'Okul adı ayarlarda tanımlı değil.')}</p></div></article>
<article class="ka-card"><div class="ka-card__body"><h3>Sete girecek sayfalar</h3>${SAYFALAR.map(([a,t])=>`<label class="ka-ods-secim">${kutu(`data-ods-sayfa="${a}"`,d.sayfa[a],t)}<span>${t}</span></label>`).join('')}</div></article>
<article class="ka-card"><div class="ka-card__body ka-ods-form"><h3>Görünüm</h3>${sec('tema','Renk',G.tema)}${sec('yazi','Yazı tipi',G.yazi)}${sec('cerceve','Çerçeve',G.cerceve)}${sec('cizim','Kapak çizimi',G.cizim)}${sec('logo','Logo',G.logo)}${alan('Alt slogan',`<input class="ka-input" data-ods-gorunum="slogan" value="${esc(G.slogan)}" maxlength="90">`)}</div></article>
<article class="ka-card"><div class="ka-card__body"><h3>Bölümler (${n}/${d.bolumler.length})</h3><p>İşaretli bölüm ve alt maddeler sete girer.</p><ol class="ka-ods-liste">${d.bolumler.map(bolumHtml).join('')}</ol>
<form class="ka-ods-ekle" data-ods-ekle><input class="ka-input" name="ad" maxlength="80" placeholder="Yeni bölüm" aria-label="Yeni bölüm" autocomplete="off" required><button type="submit" class="ka-btn ka-btn--secondary ka-btn--sm">Bölüm ekle</button></form>
<button type="button" class="ka-btn ka-btn--ghost ka-btn--sm" data-ods="sifirla">Varsayılan listeye dön</button></div></article>
${yazdirDugmesi}
</div>`;
}

/* ── olaylar ── */
const inPage=e=>!!e.target?.closest?.('[data-ods-page]');
const bolum=id=>S.durum.bolumler.find(b=>b.id===id);
const madde=el=>bolum(el.dataset.b)?.maddeler.find(m=>m.id===el.dataset.m);
function degisti(){kaydet();yenile()}
const ISLEM={
 ac:b=>{S.acik.has(b.dataset.b)?S.acik.delete(b.dataset.b):S.acik.add(b.dataset.b);yenile()},
 duzen:b=>{S.duzen=b.dataset.m;yenile()},
 bitti:()=>{S.duzen='';yenile()},
 'madde-sil':b=>{const x=bolum(b.dataset.b),m=madde(b);if(!m||!global.confirm(`“${m.ad}” silinsin mi?`))return;x.maddeler=x.maddeler.filter(y=>y!==m);degisti()},
 'bolum-sil':b=>{const x=bolum(b.dataset.b);if(!x||!global.confirm(`“${x.ad}” bölümü silinsin mi?`))return;S.durum.bolumler=S.durum.bolumler.filter(y=>y!==x);degisti()},
 sifirla:()=>{if(!global.confirm('Bölüm ve alt maddeler varsayılan listeye dönsün mü? Eklediğiniz ve değiştirdiğiniz maddeler silinir.'))return;S.durum.bolumler=varsayilan().bolumler;S.acik.clear();degisti()},
 yazdir:async()=>{if(S.mesgul)return;S.mesgul=true;yenile();try{await yazdir()}catch(e){console.warn('[Dosya seti/yazdır]',e);global.toast?.(e?.message||'Set hazırlanamadı.')}finally{S.mesgul=false;yenile()}}
};
function onClick(e){if(!inPage(e))return;const b=e.target.closest('[data-ods]');if(b&&!b.disabled)ISLEM[b.dataset.ods]?.(b)}
function onChange(e){
 if(!inPage(e))return;const el=e.target,v=el.dataset;
 if('odsBolum' in v){const b=bolum(v.b);if(b)b.acik=el.checked}
 else if('odsMadde' in v){const m=madde(el);if(m)m.acik=el.checked}
 else if('odsKvkk' in v){const b=bolum(v.b);if(b)b.kvkk=el.checked}
 else if('odsSayfa' in v)S.durum.sayfa[v.odsSayfa]=el.checked;
 else if('odsGorunum' in v)S.durum.gorunum[v.odsGorunum]=metin(el.value,90);
 else if('odsKisi' in v){const k=kisi().anahtar;S.durum.kisi[k]={...S.durum.kisi[k],[v.odsKisi]:metin(el.value,80)}}
 else if('odsBolumAd' in v){const b=bolum(v.b);if(b&&metin(el.value))b.ad=metin(el.value,80)}
 else if('odsAd' in v){const m=madde(el);if(m&&metin(el.value))m.ad=metin(el.value);S.duzen=''}
 else if('odsOgretmen' in v){S.ogretmen=el.value;yenile();return}
 else return;
 degisti();
}
function onSubmit(e){
 const f=e.target.closest?.('[data-ods-ekle]');if(!f||!inPage(e))return;
 e.preventDefault();
 const ad=metin(new global.FormData(f).get('ad'));if(!ad)return;
 if(f.dataset.b)bolum(f.dataset.b)?.maddeler.push({id:yeniId(),ad,acik:true});
 else{const id=yeniId();S.durum.bolumler.push({id,ad,acik:true,kvkk:false,maddeler:[]});S.acik.add(id)}
 degisti();
}

function open(ciz){
 yenile=ciz;S.durum=oku(global.KaPrefs?.get?.(ALAN,''));S.ogretmen='';S.duzen='';S.mesgul=false;S.acik.clear();
 offPrefs?.();offPrefs=global.KaPrefs?.remoteListen?.(uzakGeldi)||null;
 if(!bagli){bagli=true;document.addEventListener('click',onClick);document.addEventListener('change',onChange);document.addEventListener('submit',onSubmit)}
}
function close(){offPrefs?.();offPrefs=null}

global.OgretmenDosyasiSet={open,close,html,sayfalar,stil,varsayilan,temizle,secili,TEMALAR};
})(window);
