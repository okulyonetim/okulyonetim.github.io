/* Koruk Asistan — Okul Asistanı karar motoru (yalnız mantık; ekran okul-asistani.js).
 * adaylar(ctx) okul verisinden o an söylenebilecek konuları öncelik sırasıyla verir. Veri okumaz, yazmaz; tarih ve veri dışarıdan gelir.
 * Aday: {id, konu, sira, gunluk, baslik, bilgi:{simge,ad,alt}, satirlar:[{ad,alt,aday|is}], secim:[{id,ad,alt}], dugmeler:[{ad,is,...}], bekle} */
(function(kok,kur){const a=kur();if(typeof module==='object'&&module.exports)module.exports=a;else kok.OkulAsistaniCore=a})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const GUN=86400000,SAAT=3600000;
const KONULAR=[
  ['nobet','Nöbet günüm','Nöbetçi olduğunuz sabah haber verir'],
  ['defter','Nöbet defteri','Nöbet günü derslerden sonra sorar'],
  ['kazanimDers','Her dersten sonra kazanım','Ders bitince, teneffüste sorar'],
  ['kazanimGun','Gün sonunda kazanım','Yanıtlamadığınız dersleri tek seferde sorar'],
  ['yazili','Yazılı tarihleri','Yazılı haftasında tarihi girilmemiş sınıfları sorar'],
  ['analiz','Sınav analizi','Yazılıdan sonra sorar'],
  ['belirli','Belirli gün ve haftalar','Görevli olduğunuz etkinliğin öncesinde ve sonrasında'],
  ['evrak','Evrak ve raporlar','Kulüp, zümre, ŞÖK, rehberlik, Maarif, yıllık plan'],
  ['oturma','Sınıf oturma planı','Sınıfınızın planı yoksa'],
  ['yenilik','Yenilikler','Uygulamaya eklenenleri haber verir'],
  ['sayfa','Diğer sayfalarda görün','Açık sayfayla ilgili bilgi ve yardım veririm; kapalıyken yalnız ana sayfadayım'],
  ['kesif','Sayfa önerileri','Bekleyen iş yokken, haftada en fazla iki kez'],
  ['idare','İdare özeti','Gün sonunda tamamlanmayan işler']
];
const norm=v=>String(v||'').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').replace(/[^a-z0-9]+/g,' ').trim();
const sinifKey=v=>norm(v).replace(/ /g,'').replace(/sinif(i)?$/,'');
const dersKey=v=>norm(v);
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const tarih=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(v||''));return m?new Date(+m[1],+m[2]-1,+m[3]):null};
const fark=(a,b)=>Math.round((tarih(a)-tarih(b))/GUN);
const AY=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
const gunAy=v=>{const d=tarih(v);return d?`${d.getDate()} ${AY[d.getMonth()]}`:''};
const aralik=(a,b)=>{const x=tarih(a),y=tarih(b);if(!x)return'';if(!y||a===b)return gunAy(a);return x.getMonth()===y.getMonth()?`${x.getDate()}–${gunAy(b)}`:`${gunAy(a)} – ${gunAy(b)}`};
const okulYili=d=>{const y=d.getMonth()>=7?d.getFullYear():d.getFullYear()-1;return`${y}-${y+1}`};
const donemi=d=>d.getMonth()>=1&&d.getMonth()<7?'2. Dönem':'1. Dönem';
const seviye=v=>parseInt(String(v||'').match(/\d+/)?.[0]||'0',10);
/* 1–3. sınıflarda ve uygulamalı derslerde yazılı yapılmaz. */
const yaziliOlur=(sinif,ders)=>seviye(sinif)>=4&&!/beden|gorsel sanat|muzik|rehber|oyun|serbest|kulup|destekleme|teknoloji ve tasarim|bilisim|trafik/.test(dersKey(ders));

/* Art arda aynı sınıfa aynı ders tek blok sayılır: soru bloğun sonunda bir kez sorulur. */
function bloklar(dersler,segs){
  const out=[];
  [...dersler].sort((a,b)=>a.saat-b.saat).forEach(d=>{
    const s=(segs||[]).find(x=>x.type==='lesson'&&Number(x.period)===Number(d.saat));if(!s)return;
    const o=out.at(-1);
    if(o&&o.saatler.at(-1)===d.saat-1&&sinifKey(o.sinif)===sinifKey(d.sinif)&&dersKey(o.ders)===dersKey(d.ders)){o.saatler.push(d.saat);o.bit=s.end;return}
    out.push({saatler:[d.saat],sinif:d.sinif,ders:d.ders,bas:s.start,bit:s.end});
  });
  return out.map(b=>({...b,ad:`${b.saatler.length>1?`${b.saatler[0]}–${b.saatler.at(-1)}`:b.saatler[0]}. ders`}));
}
function ciftler(dersler){const m=new Map();(dersler||[]).forEach(d=>{const k=`${sinifKey(d.sinif)}|${dersKey(d.ders)}`;if(d.sinif&&d.ders&&!m.has(k))m.set(k,{sinif:d.sinif,ders:d.ders,k})});return[...m.values()].sort((a,b)=>a.sinif.localeCompare(b.sinif,'tr',{numeric:true})||a.ders.localeCompare(b.ders,'tr'))}
/* Bu yazılı için tarihi girilmemiş sınıf ve dersler. Dönem ve sırası farklı seçilmiş olsa da tarihi haftanın içindeyse girilmiş sayılır. */
function eksikYazililar(dersler,sinavlar,h){
  const var_=new Set();
  (sinavlar||[]).forEach(s=>{if(!s.tarih)return;const uyar=((s.donem||'1. Dönem')===h.donem&&(s.yaziliSirasi||'1. Yazılı')===h.sira)||(s.tarih>=h.bas&&s.tarih<=h.bit);if(uyar)String(s.siniflar||s.sinif||'').split(',').forEach(c=>var_.add(`${sinifKey(c)}|${dersKey(s.ders)}`))});
  return ciftler(dersler).filter(c=>yaziliOlur(c.sinif,c.ders)&&!var_.has(c.k));
}
const haftaAktif=(l,gun)=>(l||[]).filter(h=>h?.bas&&h?.bit&&fark(h.bas,gun)<=10&&gun<=h.bit).sort((a,b)=>a.bas.localeCompare(b.bas))[0]||null;
const analizVar=(l,sinif,s)=>l.some(a=>sinifKey(a.sinifAd)===sinifKey(sinif)&&dersKey(a.ders)===dersKey(s.ders)&&Number(a.donem)===(parseInt(s.donem,10)||1)&&Number(a.yazili)===(parseInt(s.yaziliSirasi,10)||1));

function adaylar(c){
  const out=[],gun=iso(c.now),mod=c.st?.mode||'empty',okul=!['holiday','weekend','empty'].includes(mod),bitti=mod==='after',sn=c.now.getHours()*3600+c.now.getMinutes()*60+c.now.getSeconds(),yil=okulYili(c.now),kapali=new Set(c.kapali||[]);
  const ekle=o=>{const d=c.durum(o.id);if(d==='bitti'||kapali.has(o.konu))return;out.push({...o,bekle:d==='bekle'})};
  if(c.izinli)return out;

  /* nöbet */
  const bugunNobet=(c.nobetler||[]).filter(n=>n.tarih===gun);
  if(okul&&!bitti&&bugunNobet.length)ekle({id:`nobet:${gun}`,konu:'nobet',sira:1,gunluk:true,baslik:sn<43200?'Günaydın! Bugün nöbetçisiniz.':'Bugün nöbetçisiniz.',bilgi:{simge:'1f6e1',ad:bugunNobet.map(n=>n.yer).filter(Boolean).join(', ')||'Nöbet',alt:(c.nobetArkadas||[]).length?`Sizinle birlikte: ${c.nobetArkadas.slice(0,3).join(', ')}`:''},dugmeler:[{ad:'Tamam',is:'bitti'},{ad:'Nöbet programı',is:'git',git:['management','duty','Nöbet Programı'],bitir:true}]});
  const defter=(c.nobetler||[]).filter(n=>!n.dolu&&((n.tarih===gun&&bitti)||(n.tarih<gun&&fark(gun,n.tarih)<=3))).sort((a,b)=>b.tarih.localeCompare(a.tarih))[0];
  if(okul&&defter)ekle({id:`defter:${defter.id}`,konu:'defter',sira:2,baslik:defter.tarih===gun?'Nöbet defterini doldurdunuz mu?':`${gunAy(defter.tarih)} nöbetinizin defterini doldurdunuz mu?`,bilgi:{simge:'1f4d3',ad:defter.yer||'Nöbet',alt:defter.tarih===gun?'Bugün':gunAy(defter.tarih)},dugmeler:[{ad:'Doldurdum',is:'defter',atama:defter.id,yanit:'Teşekkürler, nöbet çizelgesine işledim.'},{ad:'Sonra sor',is:'sonra',sure:defter.tarih===gun?SAAT:4*SAAT}]});

  /* kazanım */
  if(okul){
    const biten=bloklar(c.dersler||[],c.st.segments).filter(b=>b.bit<=sn).map(b=>({...b,id:`kaz:${gun}:${b.saatler[0]}`})).filter(b=>c.durum(b.id)!=='bitti'),son=biten.at(-1),k=b=>(c.kazanim?.(b)||[]).join(' ');
    const tekMi=son&&(bitti?biten.length===1:biten.length===1||kapali.has('kazanimGun'));
    if(tekMi&&!kapali.has(bitti?'kazanimGun':'kazanimDers'))ekle({id:son.id,konu:bitti?'kazanimGun':'kazanimDers',sira:3,gunluk:true,baslik:`${son.sinif} dersiniz bitti. Kazanımı deftere yazdınız mı?`,bilgi:{simge:'1f4d6',ad:`${son.sinif} ${son.ders}, ${son.ad}`,alt:k(son)},dugmeler:[{ad:'Yazdım',is:'bitti',yanit:`Tamam, ${son.sinif} işaretlendi.`},{ad:'Sonra sor',is:'sonra',sure:SAAT}]});
    else if(biten.length>1&&!kapali.has(bitti?'kazanimGun':'kazanimDers'))ekle({id:`kazg:${gun}`,konu:bitti?'kazanimGun':'kazanimDers',sira:3,gunluk:true,baslik:'Bugünkü derslerden hangilerinin kazanımını deftere yazdınız?',secim:biten.map(b=>({id:b.id,ad:`${b.ad}, ${b.sinif} ${b.ders}`,alt:k(b)})),dugmeler:[{ad:'Hepsini yazdım',is:'secimHepsi',yanit:'Harika, hepsini işaretledim.'},{ad:'İşaretlediklerimi kaydet',is:'secimSecili',yanit:'Kaydettim.'}]});
  }

  /* yazılı haftası */
  const h=haftaAktif(c.haftalar,gun);
  if(h){
    const kok=`${yil}:${h.donem[0]}-${h.sira[0]}`,eksik=eksikYazililar(c.tumDersler,c.sinavlar,h).filter(x=>c.durum(`yok:${yil}:${x.k}`)!=='bitti'),ne=`Yazılı haftası ${aralik(h.bas,h.bit)}.`;
    const tek=x=>({id:`yazili:${kok}:${x.k}`,konu:'yazili',sira:4,baslik:`${ne} ${x.sinif} ${x.ders} yazılısının tarihi henüz yok.`,bilgi:{simge:'1f4dd',ad:`${x.sinif} ${x.ders}`,alt:`${h.donem} ${h.sira}`},dugmeler:[{ad:'Tarihi gir',is:'yazili',on:{siniflar:x.sinif,ders:x.ders,donem:h.donem,yaziliSirasi:h.sira,tarih:gun>h.bas?gun:h.bas}},{ad:'Sonra',is:'sonra',sure:GUN},{ad:'Bu derste yazılı yok',is:'bitti',anahtar:`yok:${yil}:${x.k}`,yanit:'Anladım, bu dersi bir daha sormam.'}]});
    if(eksik.length===1)ekle(tek(eksik[0]));
    else if(eksik.length)ekle({id:`yazili:${kok}`,konu:'yazili',sira:4,baslik:`${ne} ${eksik.length} yazılınızın tarihi henüz yok.`,satirlar:eksik.map(x=>({ad:`${x.sinif} ${x.ders}`,simge:'1f4dd',aday:tek(x)})),dugmeler:[{ad:'Sonra',is:'sonra',sure:GUN}]});
  }else if(c.admin&&okul&&![5,6,7].includes(c.now.getMonth())&&!(c.haftalar||[]).some(x=>x?.bit>=gun))ekle({id:`haftagir:${yil}:${donemi(c.now)}`,konu:'idare',sira:8,baslik:'Sıradaki yazılı haftasının tarihlerini girelim mi?',bilgi:{simge:'1f4c6',ad:'Yazılı haftası',alt:'Öğretmenlere bu tarihlere göre hatırlatacağım.'},dugmeler:[{ad:'Tarihleri gir',is:'hafta'},{ad:'Sonra',is:'sonra',sure:7*GUN}]});

  /* sınav analizi: yazılıdan 3 gün sonra, 30 gün boyunca */
  if(c.analizler){
    const e=(c.sinavlar||[]).filter(s=>s.tarih&&s.ders&&String(s.ogretmenId||'')===String(c.tid)&&c.tid).map(s=>({s,g:fark(gun,s.tarih)})).filter(x=>x.g>=3&&x.g<=30).sort((a,b)=>a.g-b.g);
    for(const {s} of e){
      const sinif=String(s.siniflar||s.sinif||'').split(',').map(x=>x.trim()).filter(Boolean).find(x=>!analizVar(c.analizler,x,s));if(!sinif)continue;
      const id=`analiz:${s.id}`;if(c.durum(id)==='bitti')continue;
      ekle({id,konu:'analiz',sira:5,baslik:`${sinif} yazılısının sınav analizini yaptınız mı?`,bilgi:{simge:'1f4ca',ad:`${sinif} ${s.ders}`,alt:`Yazılı tarihi: ${gunAy(s.tarih)}`},dugmeler:[{ad:'Analizi aç',is:'analiz',on:{sinifAd:sinif,ders:s.ders,donem:parseInt(s.donem,10)||1,yazili:parseInt(s.yaziliSirasi,10)||1,tarih:s.tarih},sure:2*GUN},{ad:'Yaptım',is:'bitti',yanit:'Güzel, bunu bir daha sormam.'},{ad:'Sonra',is:'sonra',sure:2*GUN}]});
      break;
    }
  }

  /* belirli gün ve haftalar */
  (c.belirli||[]).filter(b=>b.bas&&!b.yapildi).forEach(b=>{
    const bit=b.bit||b.bas,kala=fark(b.bas,gun),gecti=fark(gun,bit),git={is:'git',git:['tools','form-belirli','Belirli Günler ve Haftalar']};
    if(kala>=0&&kala<=7)ekle({id:`bgo:${b.id}`,ozel:true,konu:'belirli',sira:7,baslik:`${b.ad} etkinliğinde görevlisiniz. Hazırlığa başladınız mı?`,bilgi:{simge:'1f389',ad:aralik(b.bas,bit),alt:kala===0?'Bugün':kala===1?'Yarın':`${kala} gün kaldı`},dugmeler:[{ad:'Başladım',is:'bitti',yanit:'Kolay gelsin!'},{...git,ad:'Etkinliği aç',sure:GUN},{ad:'Sonra',is:'sonra',sure:GUN}]});
    else if(gecti>=1&&gecti<=30&&!b.teslim)ekle({id:`bgs:${b.id}`,ozel:true,konu:'belirli',sira:6,baslik:`${b.ad} dosyasını hazırlayıp okul idaresine verdiniz mi?`,bilgi:{simge:'1f4c1',ad:b.ad,alt:gecti===1?'Dün sona erdi':`${gunAy(bit)} tarihinde sona erdi`},dugmeler:[{ad:'Verdim',is:'teslim',kayit:b.id,yanit:'Teşekkürler, idareye bildirdim.'},{ad:'Hazırlıyorum',is:'sonra',sure:3*GUN}]});
  });

  /* evrak ve raporlar */
  const ev=[...(c.evraklar||[])].sort((a,b)=>(a.gunFarki<0)-(b.gunFarki<0)||Math.abs(a.gunFarki)-Math.abs(b.gunFarki));
  if(ev.length&&okul)ekle({id:`evrak:${gun}`,konu:'evrak',sira:8,gunluk:true,baslik:ev.length===1?'Bekleyen bir işiniz var.':`Bekleyen ${ev.length} evrak ve işiniz var.`,satirlar:ev.slice(0,4).map(r=>({ad:r.baslik,alt:r.gunFarki<0?`${-r.gunFarki} gün geçti`:r.gunFarki===0?'Bugün son gün':`${r.gunFarki} gün kaldı`,simge:'1f4c2',is:'evrak',evrak:r})),dugmeler:[{ad:'Tamam',is:'bitti'},{ad:'Üç gün sorma',is:'sonraKonu',sure:3*GUN}]});

  /* sınıf oturma planı */
  if(c.oturma&&okul)(c.sinifim||[]).filter(s=>s.ogrenci>0&&!c.oturma.has(s.id)).forEach(s=>ekle({id:`oturma:${yil}:${donemi(c.now)[0]}:${s.id}`,konu:'oturma',sira:9,baslik:`${s.ad} sınıfınızın oturma planı henüz yok. Hazırlayalım mı?`,bilgi:{simge:'1fa91',ad:`${s.ad} sınıfı`,alt:`${s.ogrenci} öğrenci kayıtlı`},dugmeler:[{ad:'Planı hazırla',is:'oturma',sinif:s.id,sure:2*GUN},{ad:'Sonra',is:'sonra',sure:7*GUN},{ad:'Gerek yok',is:'bitti',yanit:'Tamam, bu dönem hatırlatmam.'}]}));

  /* idareye gün sonu özeti */
  if(c.idare&&bitti){
    const l=[];if(c.idare.defter.length)l.push({ad:`${c.idare.defter.length} nöbet defteri doldurulmadı`,alt:c.idare.defter.slice(0,4).join(', '),simge:'1f4d3',is:'git',git:['management','duty','Nöbet Programı']});
    if(h&&c.idare.dersler){const n=eksikYazililar(c.idare.dersler,c.sinavlar,h).length;if(n)l.push({ad:`${n} yazılının tarihi girilmedi`,alt:`${h.donem} ${h.sira}, ${aralik(h.bas,h.bit)}`,simge:'1f4dd',is:'git',git:['academic','written','Yazılı Sınavlar']})}
    if(c.idare.teslim.length)l.push({ad:`${c.idare.teslim.length} etkinlik dosyası onayınızı bekliyor`,alt:c.idare.teslim.slice(0,3).join(', '),simge:'1f4c1',is:'git',git:['tools','form-belirli','Belirli Günler ve Haftalar']});
    if(l.length)ekle({id:`idare:${gun}`,konu:'idare',sira:5,gunluk:true,baslik:'Bugün tamamlanmayan işler var.',satirlar:l,dugmeler:[{ad:'Tamam',is:'bitti'}]});
  }

  /* yenilik: son 30 günün göreve uyan ilk görülmemiş yeniliği */
  const y=(c.yenilikler||[]).filter(x=>(!x.kime||x.kime===c.rol)&&fark(gun,x.tarih)<=30&&c.durum(`yeni:${x.id}`)!=='bitti'&&(!x.sayfa||c.acilir(x.sayfa))).sort((a,b)=>b.tarih.localeCompare(a.tarih))[0];
  if(y)ekle({id:`yeni:${y.id}`,konu:'yenilik',sira:10,baslik:'Uygulamada yeni bir şey var!',bilgi:{simge:y.simge||'1f4e2',ad:y.ad,alt:y.metin},dugmeler:[...(y.sayfa?[{ad:'Göster',is:'sayfa',sayfa:y.sayfa,bitir:true}]:[]),{ad:'Tamam',is:'bitti'}]});

  /* sayfa önerisi: hiç açılmamış, bu kullanıcıya açık sayfalardan */
  const acilan=new Set(c.acilan||[]),o=(c.oneriler||[]).find(x=>(!x.kime||x.kime===c.rol)&&!acilan.has(x.sayfa)&&c.durum(`kesif:${x.sayfa}`)!=='bitti'&&c.acilir(x.sayfa));
  if(o)ekle({id:`kesif:${o.sayfa}`,konu:'kesif',sira:11,baslik:'Bugün her şey yolunda. Bu ilginizi çekebilir:',bilgi:{simge:o.simge,ad:o.ad,alt:o.metin},dugmeler:[{ad:'Göz at',is:'sayfa',sayfa:o.sayfa,bitir:true},{ad:'İlgilenmiyorum',is:'bitti',yanit:'Anladım, bunu bir daha önermem.'}]});
  return out.sort((a,b)=>a.sira-b.sira);
}

/* "Eksik evraklarım neler?": balonun günlük sıklık ve erteleme kurallarına bakmadan, tamamlanmamış her iş tek listede; geciken önce. */
function eksikler(c){
  const gun=iso(c.now),l=[],ek=(kala,o)=>l.push({...o,kala,alt:[o.alt,kala===null?'':kala<0?`${-kala} gün gecikti`:kala===0?'Bugün son gün':`${kala} gün kaldı`].filter(Boolean).join(', ')});
  (c.evraklar||[]).forEach(r=>ek(r.gunFarki,{ad:r.baslik,alt:r.altBaslik||'',simge:'1f4c2',calis:r.git}));
  (c.nobetler||[]).filter(n=>!n.dolu&&n.tarih<=gun&&fark(gun,n.tarih)<=30).forEach(n=>ek(null,{ad:n.tarih===gun?'Bugünkü nöbet defteri doldurulacak':'Nöbet defteri doldurulmadı',alt:[gunAy(n.tarih),n.yer].filter(Boolean).join(', '),simge:'1f4d3',git:['management','duty','Nöbet Programı']}));
  const h=haftaAktif(c.haftalar,gun);
  if(h)eksikYazililar(c.tumDersler,c.sinavlar,h).filter(x=>c.durum(`yok:${okulYili(c.now)}:${x.k}`)!=='bitti').forEach(x=>ek(fark(h.bit,gun),{ad:`${x.sinif} ${x.ders} yazılı tarihi girilmedi`,simge:'1f4dd',yazili:{siniflar:x.sinif,ders:x.ders,donem:h.donem,yaziliSirasi:h.sira,tarih:gun>h.bas?gun:h.bas}}));
  if(c.analizler&&c.tid)(c.sinavlar||[]).filter(s=>s.tarih&&s.ders&&String(s.ogretmenId||'')===String(c.tid)&&fark(gun,s.tarih)>=1&&fark(gun,s.tarih)<=60).forEach(s=>String(s.siniflar||s.sinif||'').split(',').map(x=>x.trim()).filter(x=>x&&!analizVar(c.analizler,x,s)).forEach(x=>{if(c.durum(`analiz:${s.id}`)!=='bitti')ek(null,{ad:`${x} ${s.ders} sınav analizi yapılmadı`,alt:`Yazılı tarihi ${gunAy(s.tarih)}`,simge:'1f4ca',analiz:{sinifAd:x,ders:s.ders,donem:parseInt(s.donem,10)||1,yazili:parseInt(s.yaziliSirasi,10)||1,tarih:s.tarih}})}));
  (c.belirli||[]).filter(b=>b.bas&&!b.yapildi).forEach(b=>{const kala=fark(b.bas,gun),git=['tools','form-belirli','Belirli Günler ve Haftalar'];if(kala>=0&&kala<=14)ek(null,{ad:`${b.ad} hazırlığı`,alt:`Görevlisiniz, ${aralik(b.bas,b.bit||b.bas)}`,simge:'1f389',git});else if(kala<0&&gun>(b.bit||b.bas)&&!b.teslim)ek(null,{ad:`${b.ad} dosyası teslim edilmedi`,alt:`${gunAy(b.bit||b.bas)} tarihinde sona erdi`,simge:'1f4c1',git})});
  if(c.oturma)(c.sinifim||[]).filter(s=>s.ogrenci>0&&!c.oturma.has(s.id)).forEach(s=>ek(null,{ad:`${s.ad} sınıf oturma planı yok`,simge:'1fa91',sayfa:'class-seats',sinif:s}));
  return l.sort((a,b)=>(a.kala===null?.5:a.kala)-(b.kala===null?.5:b.kala));
}

/* "Sedat Bey, bugün nöbetçisiniz." — özel adla başlayan cümlenin ilk harfi korunur. */
function hitapli(metin,hitap,ozel=false){
  const t=String(metin||'');if(!hitap||!t)return t;
  const s=/^(Günaydın|Teşekkürler|Tamamdır|Tamam|Güzel|Harika|Anladım|Kolay gelsin|Kaydettim)(?=[\s!.,])/.exec(t);if(s)return`${s[1]} ${hitap}${t.slice(s[1].length)}`;
  return`${hitap}, ${ozel?t:t[0].toLocaleLowerCase('tr')+t.slice(1)}`;
}
/* Zamanı kaçınca anlamını yitiren konular: her sayfada ve günlük sınıra sayılmadan söylenir. */
const ANLIK=new Set(['nobet','defter','kazanimDers','kazanimGun']);
/* Şimdi hangi aday gösterilsin? s: {derste, anaSayfa, sonGosterim, bugunSayi, haftaKesif, now} */
function sec(liste,s){
  if(s.derste)return null;
  const saat=s.now.getHours();if(saat<7||saat>=22)return null;
  const ara=s.now.getTime()-(s.sonGosterim||0);
  return liste.find(a=>{
    if(a.bekle)return false;
    if(ANLIK.has(a.konu))return ara>=45000;
    if(!s.anaSayfa||s.bugunSayi>=3||ara<10*60000)return false;
    if(a.konu==='kesif')return s.bugunSayi===0&&s.haftaKesif<2&&!liste.some(x=>!['kesif','yenilik'].includes(x.konu)&&!x.bekle);
    return true;
  })||null;
}
/* Bugün "Sonra" denen ve hâlâ tamamlanmamış konular (baykuşun kırmızı rozeti). Bir grubun tek satırı ertelendiyse grup sayılır; kazanımda gün içindeki soru kimliği değişebilir. */
function ertelenenler(liste,idler){
  const l=idler||[],kaz=x=>/^kazg?:/.test(x);
  return l.length?liste.filter(a=>a.konu!=='kesif'&&a.konu!=='yenilik'&&l.some(x=>x===a.id||x.startsWith(`${a.id}:`)||a.id.startsWith(`${x}:`)||kaz(x)&&kaz(a.id))):[];
}
return{hitapli,KONULAR,ANLIK,adaylar,ertelenenler,eksikler,sec,bloklar,eksikYazililar,haftaAktif,yaziliOlur,sinifKey,dersKey,iso,aralik,gunAy,okulYili,donemi,fark};
});
