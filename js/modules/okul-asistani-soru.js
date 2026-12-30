/* Koruk Asistan — Okul Asistanı "Bana sorun": soruyu cihazdaki okul verisinden yanıtlar (yalnız mantık).
 * Ağ çağrısı yoktur; soru ve okul verisi cihazdan çıkmaz, internetsiz çalışır.
 * yanitla(soru, veri) → {baslik, satirlar:[{ad,alt,simge,git:[modul,sayfa,ad,kayitId]|sayfa}], bos?, ac?}
 * adimlar: "nasıl" sorusunda sayfanın yapılış adımları. v.acik: açık sayfanın kimliği; "burada ne yapabilirim" ve sayfası belirsiz sorular ona göre yanıtlanır.
 * ac: istenen sayfa kesin; ekran düğme beklemeden açar. Sayfa eşlemesi okul-asistani-rehber.js'tedir. */
(function(kok,kur){const a=kur(typeof module==='object'&&module.exports?require('./okul-asistani-rehber.js'):kok.OkulAsistaniRehber,typeof module==='object'&&module.exports?require('./okul-asistani-yardim.js'):kok.OkulAsistaniYardim);if(typeof module==='object'&&module.exports)module.exports=a;else kok.OkulAsistaniSoru=a})(typeof window!=='undefined'?window:globalThis,function(R,Y){
'use strict';
const norm=v=>String(v||'').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').replace(/['’]/g,' ').replace(/[^a-z0-9]+/g,' ').trim();
const GUN=['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'],AY=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const ekle=(d,n)=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()+n);return x};
const tarih=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(v||''));return m?new Date(+m[1],+m[2]-1,+m[3]):null};
const uzun=v=>{const d=tarih(v);return d?`${d.getDate()} ${AY[d.getMonth()]} ${GUN[d.getDay()]}`:'Tarih yok'};
const sinifKey=v=>norm(v).replace(/ /g,'');
/* "Bahçe" / "bahcede", "Matematik" / "matematikten", "matematiğe": sözcük, aranan sözcükle başlıyorsa ek almış sayılır. */
const gecer=(q,ad)=>{const a=norm(ad).split(' ').filter(x=>x.length>1);if(!a.length)return false;const w=q.split(' ');const yum={k:'g',t:'d',p:'b'};return a.every(x=>{const v=yum[x.at(-1)]?x.slice(0,-1)+yum[x.at(-1)]:x;return w.some(y=>y===x||(x.length>=3&&(y.startsWith(x)||(x.length>=4&&v!==x&&y.startsWith(v)))&&y.length-x.length<=6))})};

/* zaman: {bas, bit, ad} — soruda geçmiyorsa null */
function zaman(q,now){
  const t=n=>iso(ekle(now,n)),g=(now.getDay()+6)%7,w=q.split(' '),haftaya=/haftaya|gelecek hafta|onumuzdeki hafta|sonraki hafta/.test(q);
  if(/\b(obur gun|ertesi gun)/.test(q))return{bas:t(2),bit:t(2),ad:'Öbür gün'};
  if(/\byarin/.test(q))return{bas:t(1),bit:t(1),ad:'Yarın'};
  if(/\bbugun|\bsu an|\bsimdi/.test(q))return{bas:t(0),bit:t(0),ad:'Bugün'};
  const i=GUN.map(norm).findIndex(x=>w.some(y=>y===x||(y.startsWith(x)&&!(x==='pazar'&&y.startsWith('pazartesi'))&&!(x==='cuma'&&y.startsWith('cumartesi'))&&y.length-x.length<=4)));
  if(i>=0){const n=(i-now.getDay()+7)%7+(haftaya&&(i-now.getDay()+7)%7+g<7?7:0);return{bas:t(n),bit:t(n),ad:GUN[i]}}
  if(haftaya)return{bas:t(7-g),bit:t(13-g),ad:'Gelecek hafta'};
  if(/\bbu hafta/.test(q))return{bas:t(0),bit:t(6-g),ad:'Bu hafta'};
  if(/\bbu ay/.test(q))return{bas:t(0),bit:iso(new Date(now.getFullYear(),now.getMonth()+1,0)),ad:'Bu ay'};
  return null;
}
function sinifBul(q,siniflar){const m=[...q.matchAll(/\b(\d{1,2}) ?([a-z])\b/g)].map(x=>x[1]+x[2]);return siniflar.find(s=>m.includes(sinifKey(s.ad)))||siniflar.filter(s=>norm(s.ad).length>3).find(s=>gecer(q,s.ad))||null}
/* Önce ad ve soyad birlikte; olmazsa yalnız adı tek kişiye uyan. */
function kisiBul(q,l){const tam=l.filter(o=>norm(o.ad).includes(' ')&&gecer(q,o.ad));if(tam.length)return tam;const w=q.split(' ');const tek=l.filter(o=>norm(o.ad).split(' ').some(x=>x.length>=3&&w.some(y=>y===x||(y.startsWith(x)&&/^(in|un|nin|nun|a|e|ya|ye|i|u|yi|yu|dan|den|da|de)$/.test(y.slice(x.length))))));return tek}

function yanitla(soru,v){
  const q=norm(soru);if(!q)return null;
  const now=v.now,bugun=iso(now),z=zaman(q,now),sinif=sinifBul(q,v.siniflar),dersler=[...new Set(v.program.map(p=>p.ders).filter(Boolean))].sort((a,b)=>b.length-a.length),ders=dersler.find(d=>gecer(q,d))||null,ogr=kisiBul(q,v.ogretmenler),ben=/\b(ben|benim|bana)\b|\w+(im|um)\b|miyim|muyum|yim\b|yum\b|deyim/.test(q),kimin=ogr.length===1?ogr[0]:null;
  const araligi=(x,a)=>x>=a.bas&&x<=a.bit,donus=(baslik,satirlar=[],bos=false)=>({baslik,satirlar,bos}),adi=id=>v.ogretmenler.find(o=>o.id===id)?.ad||'',kendi=v.ogretmenler.find(o=>o.id===v.tid)||null;

  /* Sayfa isteği: "… listesi oluşturmam lazım", "… nereden giriyorum", "… sayfasını aç". Bilgi soruları (kim, ne zaman, hangi) aşağıda yanıtlanır. */
  const sayfalar=R.esle(q,v.adlar).map(x=>({...x,...v.sayfa(x.id)})).filter(x=>x.ad),
    bilgiS=/\b(kim|kimler|kac|kacta|hangi|neler|ne zaman|ne var|var mi|nerede)\b/.test(q)&&!/\bnasil|nereden|sayfa|goster\w*\b/.test(q),
    goturS=/\b(ac|acar|acsana|acarmisin|acabilir|gotur\w*|yonlendir\w*|gidelim|gitmek|git)\b/.test(q)&&!/\b(ne zaman|kacta)\b/.test(q),
    isS=/\b(olustur|hazirla|yazdir|cikar|ekle|duzenle|kaydet|degis|yukle|indir|doldur|puanla|taratmak|birlestir)\w*|\b(yap(ma|aca|mak|mam|iyor|ari|abil|il)|gir(ece|iyor|mek|mem|eri|ebil|il)|yaz(aca|mak|mam|iyor|ari)|al(aca|mak|mam)|at(mak|aca)|gonder|tut(aca|mak)|ver(ece|mek))\w*|\b(lazim|gerek\w*|istiyor\w*|nasil|nereden|nereye|sayfa\w*)\b/.test(q);
  const adimla=(id,baslik,sat=[])=>{const y=Y?.bul(id,v.suz?.(id));return y?.adimlar.length?{...donus(baslik||y.ne,sat),adimlar:y.adimlar}:null},nasilS=/\bnasil\b|\bne ise yarar|\bnedir\b/.test(q);
  /* Açık sayfa hakkında: "bu sayfa ne işe yarar", "burada ne yapabilirim", "yardım" */
  if(v.acik&&(/^(yardim( et| lazim)?|nasil( yapilir| yapiyorum| yapacagim| kullanilir| kullanacagim)?|ne yapabilirim|ne yapacagim|bu ne(dir)?)$/.test(q)||/\b(bu (sayfa|ekran|bolum|menu)\w*|burada\w*|burasi|buranin)\b/.test(q)&&/\b(ne\w*|nasil|yardim|anlat\w*|yap\w*|yarar|kullan\w*)\b/.test(q))){const y=adimla(v.acik);if(y)return y}
  function sayfaYaniti(){
    const e=sayfalar[0];if(!e)return null;const l=sayfalar.filter(x=>x.izin&&x.puan>=e.puan*.72),sat=x=>({ad:x.ad,alt:x.alt,simge:x.simge||'1f4c2',sayfa:x.id,...(sinif?{sinif}:{})}),kesin=e.puan>=.62&&(sayfalar[1]?.puan||0)<=e.puan*.86;
    if(!e.izin&&e.puan>=.5&&(kesin||!l.length))return donus(`${e.ad} sayfası hesabınıza açık değil. Bu işi okul yönetimi yapıyor.`,l.slice(0,3).map(sat));
    if(!l.length)return null;
    if(kesin&&(goturS||(isS&&!/\bnasil\b/.test(q))))return{...donus(`${e.ad} sayfasını açıyorum.`,[sat(e)]),ac:true};
    if(nasilS&&(kesin||l.length===1)){const y=adimla(l[0].id,v.acik===l[0].id?'Bu sayfada şöyle yapılır:':`${l[0].ad} sayfasında şöyle yapılır:`,v.acik===l[0].id?[]:[sat(l[0])]);if(y)return y}
    return donus(kesin||l.length===1?'Bunu şu sayfada yapabilirsiniz:':'Şu sayfalar işinizi görebilir:',(kesin?l.slice(0,1):l.slice(0,4)).map(sat));
  }

  /* eksik ve bekleyen işler */
  if(/\b(eksik|eksig\w*|bekleyen|geciken|gecikmis|tamamlanmayan|tamamlamadig\w*|kalan|unuttug\w*|yapmadig\w*|vermedig\w*|vermeyen\w*|teslim etmeyen\w*)\b/.test(q)&&!/ogrenci|\bodev/.test(q)&&(/evrak|rapor|belge|dosya|gorev|\bis(im|ler|lerim|ler?im)?\b|\bne(ler|yim|lerim)?\b|plan|defter|eksikler|eksig|ogretmenler/.test(q)||/^\w+$/.test(q))||/\beksik(lerim|lerimi|ligim|igim)\b|eksigim|yapilacak(lar|larim| isler\w*)\b(?! list)|\bislerim\b|(bugun|bu hafta) ne(ler)? yap(maliyim|mam|acagim)|ne yapmam (lazim|gerek)/.test(q)&&!(sayfalar[0]?.puan>=.6)){
    const cogul=/ogretmenler|hangi ogretmen|\bkim(ler|in|lerin)?\b|herkes|okulda|etmeyen|vermeyen/.test(q),kisi=kimin&&kimin!==kendi?kimin:null;
    if((cogul||kisi)&&!v.yonetici)return donus('Başka öğretmenlerin evrak durumunu yalnız okul yönetimi görebilir.');
    if(kisi){const l=v.eksikler(kisi.id);return l.length?donus(`${kisi.ad}: ${l.length} eksik ya da bekleyen iş var.`,l.slice(0,12)):donus(`${kisi.ad} için eksik evrak görünmüyor.`)}
    if(cogul||(v.yonetici&&!v.tid)){
      const l=v.ogretmenler.map(o=>({o,e:v.eksikler(o.id)})).filter(x=>x.e.length).sort((a,b)=>b.e.length-a.e.length),k=v.yonetici&&!cogul?v.eksikler(''):[];
      return l.length||k.length?donus(k.length?`Size ait ${k.length} iş bekliyor${l.length?`; ${l.length} öğretmenin de eksiği var`:''}.`:`${l.length} öğretmenin eksik ya da bekleyen işi var:`,[...k.slice(0,8),...l.slice(0,12).map(x=>({ad:x.o.ad,alt:`${x.e.length} iş: ${x.e.slice(0,2).map(y=>y.ad).join(', ')}${x.e.length>2?'…':''}`,simge:'1f469-200d-1f3eb',soru:`${x.o.ad} eksik evrakları`}))]):donus('Uygulamadaki kayıtlara göre eksik ya da bekleyen evrak yok.');
    }
    if(!v.tid)return donus('Hesabınız bir öğretmen kaydına bağlı olmadığı için size ait evrakları göremiyorum.');
    const l=v.eksikler(v.tid),gec=l.filter(x=>x.kala<0).length,dosya=v.sayfa('ogretmen-dosyasi');
    return l.length?donus(`${l.length} eksik ya da bekleyen işiniz var${gec?`, ${gec} tanesi gecikmiş`:''}:`,l.slice(0,12)):donus('Uygulamadaki kayıtlara göre eksik evrakınız yok.',dosya?.izin?[{ad:'Öğretmen Dosyası',alt:'Dosyanızda bulunması gereken evrakların tam listesi',simge:'1f4c1',sayfa:'ogretmen-dosyasi'}]:[]);
  }

  /* hava */
  if(/\bhava(si|lar)?\b|yagmur|kar yag|sicaklik/.test(q))return donus(v.hava||'Hava bilgisi henüz gelmedi. Ayrıntılar bu ekranda:',[{ad:'Hava durumu',alt:'Saatlik ve günlük tahmin',simge:'1f31e',hava:true}]);

  if((goturS||isS)&&!bilgiS&&sayfalar[0]?.puan>=.5&&!(/kazanim|\bkonu/.test(q)&&sinif)){const y=sayfaYaniti();if(y)return y}

  /* sınıf öğretmeni */
  if(sinif&&/(sinif|rehber|sube)[a-z]* (rehber )?ogretmen/.test(q))return donus(sinif.ogretmenId&&adi(sinif.ogretmenId)?`${sinif.ad} sınıfının öğretmeni ${adi(sinif.ogretmenId)}.`:`${sinif.ad} sınıfına öğretmen atanmamış.`);

  /* nöbet */
  if(/nobet/.test(q)){
    const git=['management','duty','Nöbet Programı'],kisi=kimin||(!/\bkim|kimler/.test(q)&&(ben||!z)?kendi:null),a=z||{bas:bugun,bit:iso(ekle(now,45)),ad:''};
    if(kisi){
      const l=v.nobetler.filter(n=>n.ogretmenId===kisi.id&&araligi(n.tarih,a)).sort((x,y)=>x.tarih.localeCompare(y.tarih)),siz=kisi===kendi;
      if(!l.length)return donus(`${a.ad?`${a.ad} `:'Önümüzdeki günlerde '}${siz?'nöbetiniz':`${kisi.ad} için nöbet`} yok.`.replace(/^./,x=>x.toLocaleUpperCase('tr')));
      return donus(siz?(l.length===1?`Nöbetiniz ${uzun(l[0].tarih)} günü.`:'Nöbet günleriniz:'):`${kisi.ad} nöbet günleri:`,l.slice(0,6).map(n=>({ad:uzun(n.tarih),alt:n.yer,simge:'1f6e1',git})));
    }
    const g=z||{bas:bugun,bit:bugun,ad:'Bugün'},l=v.nobetler.filter(n=>araligi(n.tarih,g)).sort((x,y)=>x.tarih.localeCompare(y.tarih));
    return l.length?donus(`${g.ad} nöbetçiler:`,l.slice(0,8).map(n=>({ad:n.ad||adi(n.ogretmenId),alt:[n.yer,g.bas!==g.bit?uzun(n.tarih):''].filter(Boolean).join(', '),simge:'1f6e1',git}))):donus(`${g.ad} için nöbet kaydı yok.`);
  }

  /* yemek */
  if(/yemek|\bmenu/.test(q)&&!/tarif/.test(q)){const g=z&&z.bas===z.bit?z:{bas:bugun,ad:'Bugün'},l=v.yemek(g.bas);return l.length?donus(`${g.ad} yemekte: ${l.join(', ')}.`):donus(`${g.ad} için yemek menüsü girilmemiş.`)}

  /* izinliler */
  if(/izinli|raporlu/.test(q)){const g=z&&z.bas===z.bit?z:{bas:bugun,ad:'Bugün'},l=v.izinliler(g.bas);return l.length?donus(`${g.ad} izinli olanlar:`,l.map(x=>({ad:x.ad,alt:x.alt||'',simge:'1f3d6'}))):donus(`${g.ad} izinli öğretmen yok.`)}

  /* yazılılar */
  if(/yazili|sinav/.test(q)&&!/analiz|sonuc|teslim|tutanak|deneme|gozetmen/.test(q)){
    const a=z||{bas:bugun,bit:iso(ekle(now,200)),ad:''},l=v.sinavlar.filter(s=>s.tarih&&araligi(s.tarih,a)&&(!sinif||s.siniflar.some(x=>sinifKey(x)===sinifKey(sinif.ad)))&&(!ders||norm(s.ders)===norm(ders))).sort((x,y)=>x.tarih.localeCompare(y.tarih)),ne=[sinif?.ad,ders].filter(Boolean).join(' ');
    if(!l.length)return donus(`${[a.ad,ne].filter(Boolean).join(', ')||'Önümüzdeki günler'} için girilmiş yazılı tarihi yok.`,[{ad:'Yazılı Sınavlar',alt:'Takvimi açın',simge:'1f4dd',sayfa:'written'}]);
    return donus(l.length===1?`${l[0].siniflar.join(', ')} ${l[0].ders} yazılısı ${uzun(l[0].tarih)} günü.`:`${ne?`${ne} yazılıları`:'Yaklaşan yazılılar'}:`,l.slice(0,6).map(s=>({ad:`${s.siniflar.join(', ')} ${s.ders}`,alt:[uzun(s.tarih),s.saat?`${s.saat}. ders`:''].filter(Boolean).join(', '),simge:'1f4dd',git:['academic','written','Yazılı Sınavlar',s.id]})));
  }

  /* kazanım */
  if(/kazanim|\bkonu(su|lar|muz)?\b|ogrenme cikti/.test(q)){
    const g=z?.bas||bugun,l=sinif||ders?[...new Map(v.program.filter(p=>(!sinif||sinifKey(p.sinif)===sinifKey(sinif.ad))&&(!ders||p.ders===ders)&&(sinif&&ders||!v.tid||p.ogretmenId===v.tid)).map(p=>[`${p.sinif}|${p.ders}`,p])).values()]:[...new Map(v.program.filter(p=>p.ogretmenId===v.tid&&p.gun===tarih(g).getDay()).map(p=>[`${p.sinif}|${p.ders}`,p])).values()];
    const r=l.slice(0,5).map(p=>({ad:`${p.sinif} ${p.ders}`,alt:v.kazanim(p).join(' ')||'Bu hafta için kazanım bulunamadı.',simge:'1f4d6',sayfa:'plans'}));
    return r.length?donus('Bu haftanın kazanımları:',r):donus('Bu soru için ders bulamadım. Sınıfı ve dersi yazarsanız bakarım.');
  }

  /* tatil */
  if(/tatil/.test(q)){const l=v.tatiller.filter(t=>t.tarih>=bugun).sort((a,b)=>a.tarih.localeCompare(b.tarih)),o=[];l.forEach(t=>{const s=o.at(-1);if(s&&s.ad===t.ad&&(tarih(t.tarih)-tarih(s.bit))/864e5<=3)s.bit=t.tarih;else o.push({ad:t.ad,bas:t.tarih,bit:t.tarih})});return o.length?donus('Yaklaşan tatiller:',o.slice(0,4).map(t=>({ad:t.ad||'Tatil',alt:t.bas===t.bit?uzun(t.bas):`${uzun(t.bas)} – ${uzun(t.bit)}`,simge:'1f3d6'}))):donus('Girilmiş yaklaşan tatil yok.')}

  /* belirli günler */
  if(/belirli gun|etkinlik/.test(q)){const l=v.belirli.filter(b=>(b.bit||b.bas)>=bugun&&(!ben||b.ogretmenler.includes(v.tid))).sort((a,b)=>a.bas.localeCompare(b.bas));return l.length?donus(ben?'Görevli olduğunuz etkinlikler:':'Yaklaşan belirli gün ve haftalar:',l.slice(0,5).map(b=>({ad:b.ad,alt:uzun(b.bas),simge:'1f389',git:['tools','form-belirli','Belirli Günler ve Haftalar']}))):donus('Yaklaşan etkinlik yok.')}

  /* zil saatleri */
  if(/\bzil|kacta|saat kac|ders saat|teneffus/.test(q)&&!sinif&&!kimin){const n=q.match(/\b(\d)\b/),l=n?v.saatler.filter(s=>s.saat===+n[1]):v.saatler;if(l.length)return n?donus(`${l[0].saat}. ders ${l[0].bas} ile ${l[0].bit} arasında.`):donus(`Dersler ${l[0].bas} ile başlıyor, ${l.at(-1).bit} ile bitiyor.`,l.map(s=>({ad:`${s.saat}. ders`,alt:`${s.bas} – ${s.bit}`,simge:'23f0'})))}

  /* bu sınıfın bu dersine kim giriyor */
  if(sinif&&(ders&&/\bkim|ogretmen/.test(q))){const k=[...new Set(v.program.filter(p=>sinifKey(p.sinif)===sinifKey(sinif.ad)&&p.ders===ders).map(p=>adi(p.ogretmenId)).filter(Boolean))];return donus(k.length?`${sinif.ad} ${ders} dersine ${k.join(', ')} giriyor.`:`${sinif.ad} sınıfının programında ${ders} dersi yok.`)}

  /* öğrenci sayısı */
  if(/kac ogrenci|mevcudu?|ogrenci sayisi/.test(q)&&v.ogrenciler){const n=sinif?v.ogrenciler.filter(o=>o.sinifId===sinif.id).length:v.ogrenciler.length;return donus(sinif?`${sinif.ad} sınıfında ${n} öğrenci var.`:`Okulda ${n} öğrenci kayıtlı.`)}

  /* ders programı */
  if(/\bders|\bprogram|\bbos\b|hangi sinif|nerede|girecek|giriyor/.test(q)&&(sinif||kimin||ben||z||/su an|simdi/.test(q))&&!/deftere|kesim|liste|saatleri sayfa/.test(q)){
    const g=z&&z.bas===z.bit?z:{bas:bugun,ad:'Bugün'},gun=tarih(g.bas).getDay(),git=['academic','schedule','Ders Programı'],saat=s=>{const x=v.saatler.find(y=>y.saat===s);return x?`${x.bas} – ${x.bit}`:''};
    if(sinif&&!kimin){const l=v.program.filter(p=>sinifKey(p.sinif)===sinifKey(sinif.ad)&&p.gun===gun).sort((a,b)=>a.saat-b.saat);return l.length?donus(`${sinif.ad} sınıfının ${g.ad.toLocaleLowerCase('tr')} dersleri:`,l.map(p=>({ad:`${p.saat}. ders ${p.ders}`,alt:[adi(p.ogretmenId),saat(p.saat)].filter(Boolean).join(', '),simge:'1f4c5',git}))):donus(`${sinif.ad} sınıfının ${g.ad.toLocaleLowerCase('tr')} dersi yok.`)}
    const k=kimin||kendi;if(k){
      const l=v.program.filter(p=>p.ogretmenId===k.id&&p.gun===gun).sort((a,b)=>a.saat-b.saat),siz=k===kendi;
      if(/su an|simdi|nerede/.test(q)&&v.simdi){const p=l.find(x=>x.saat===v.simdi);return donus(p?`${siz?'Şu an dersiniz':`${k.ad} şu an`} ${p.sinif} sınıfında: ${p.ders}.`:`${siz?'Şu an dersiniz yok':`${k.ad} şu an derste değil`}.`)}
      if(/\bbos\b/.test(q)){const b=v.saatler.filter(s=>!l.some(p=>p.saat===s.saat));return donus(b.length?`${g.ad} boş ${siz?'saatleriniz':'saatleri'}:`:`${g.ad} boş saat yok.`,b.map(s=>({ad:`${s.saat}. ders`,alt:`${s.bas} – ${s.bit}`,simge:'23f0'})))}
      return l.length?donus(`${g.ad} ${siz?`${l.length} dersiniz var`:`${k.ad} dersleri`}:`,l.map(p=>({ad:`${p.saat}. ders ${p.sinif} ${p.ders}`,alt:saat(p.saat),simge:'1f4c5',git}))):donus(`${g.ad} ${siz?'dersiniz':`${k.ad} dersi`} yok.`);
    }
  }

  /* öğrenci: adıyla ya da numarasıyla */
  if(v.ogrenciler){
    const no=/\b(no|numara\w*|nolu)\b/.test(q)&&q.match(/\b(\d{1,5})\b/)?.[1],l=no?v.ogrenciler.filter(o=>String(o.no)===no):v.ogrenciler.filter(o=>norm(o.ad).includes(' ')&&gecer(q,o.ad));
    if(l.length)return donus(l.length===1?`${l[0].ad}, ${l[0].sinif||'sınıfı yok'} sınıfında${l[0].no?`, okul numarası ${l[0].no}`:''}.`:'Bu öğrencileri buldum:',l.slice(0,6).map(o=>({ad:o.ad,alt:[o.sinif,o.no?`No ${o.no}`:''].filter(Boolean).join(', '),simge:'1f9d2',ogrenci:o.id})));
  }

  /* sayfa */
  if(sayfalar[0]?.puan>=(kimin||bilgiS?.6:.4)){const y=sayfaYaniti();if(y)return y}
  if(kimin)return donus(kimin.ad,[{ad:kimin.ad,alt:kimin.brans||'Öğretmen',simge:'1f469-200d-1f3eb',ogretmen:kimin.id}]);
  if(v.acik){const y=adimla(v.acik,isS||nasilS?'Bu sayfada şunlar yapılır:':'Buna yanıtım yok; bu sayfada şunlar yapılır:');if(y)return{...y,bos:true}}
  return donus('Bunu henüz bilmiyorum. Nöbet, ders programı, yazılı, kazanım, yemek, öğrenci, eksik evraklarınızı sorabilir ya da yapmak istediğiniz işi yazabilirsiniz.',[],true);
}
return{yanitla,zaman,norm};
});
