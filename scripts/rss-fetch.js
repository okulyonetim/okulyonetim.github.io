/* ====================================================================
   scripts/rss-fetch.js
   GitHub Actions tarafından her saat çalıştırılır (bkz. .github/workflows/rss-fetch.yml).

   Akış:
     1) 10 günden eski haberleri oy_haberler koleksiyonundan temizler.
     2) oy_haberKaynaklari koleksiyonundaki AKTİF kaynakları okur
        (Kaynak Yönetimi ekranından admin tarafından dinamik eklenir/silinir).
     3) Her kaynağın RSS/Atom beslemesini çeker ve ayrıştırır.
     4) Yalnız son 10 güne ait, daha önce eklenmemiş haberleri oy_haberler'e yazar.
     5) Yeni haberler için, cihazların kategori ve bildirim saati tercihine göre
        (oy_cihazTokenleri.kategoriler, bildirimSaatBaslangic, bildirimSaatBitis)
        FCM push bildirimi gönderir. Kategori tercihi yoksa/boşsa cihaz TÜM
        kategorilerden bildirim alır; saat tercihi yoksa geriye dönük uyumluluk
        için saat kısıtı uygulanmaz.

   GitHub Secrets'a eklenmesi gereken:
   FIREBASE_SERVICE_ACCOUNT → Firebase Console > Proje Ayarları >
   Hizmet Hesapları > Yeni Özel Anahtar Oluştur (JSON içeriği)
   ==================================================================== */

const admin = require('firebase-admin');
/* js/core/core.js HABER_SAKLAMA_MS ile aynı süre. */
const HABER_SAKLAMA_GUNU = 10;
const BIR_GUN_MS = 24 * 60 * 60 * 1000;

function haberTarihiMs(v){
  if(!v) return NaN;
  if(typeof v.toDate === 'function') return v.toDate().getTime();
  if(v instanceof Date) return v.getTime();
  const ms = new Date(v).getTime();
  return Number.isFinite(ms) ? ms : NaN;
}

function sonBirAyIcindeMi(v, simdi = Date.now()){
  const ms = haberTarihiMs(v);
  return Number.isFinite(ms) && ms >= simdi - HABER_SAKLAMA_GUNU * BIR_GUN_MS;
}

function gecerliSaatMi(v){
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(v || ''));
}

function turkiyeSaatiHHMM(simdi = new Date()){
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).format(simdi);
}

/* Cihazda kaydedilmiş haber bildirim saatini uygular.
   - Başlangıç/bitiş yoksa eski cihazları susturmamak için izin verilir.
   - 07:00–23:00 gibi normal aralıklar doğrudan karşılaştırılır.
   - 22:00–06:00 gibi gece yarısını aşan aralıklar da desteklenir.
   - Başlangıç ve bitiş aynıysa 24 saat açık kabul edilir. */
function bildirimSaatiUygunMu(cihaz, saatHHMM = turkiyeSaatiHHMM()){
  const baslangic = String(cihaz?.bildirimSaatBaslangic || '');
  const bitis = String(cihaz?.bildirimSaatBitis || '');
  if(!gecerliSaatMi(baslangic) || !gecerliSaatMi(bitis)) return true;
  if(!gecerliSaatMi(saatHHMM)) return false;
  if(baslangic === bitis) return true;
  if(baslangic < bitis) return saatHHMM >= baslangic && saatHHMM <= bitis;
  return saatHHMM >= baslangic || saatHHMM <= bitis;
}

/* Yalnız süresi dolan kayıtlar okunur. Koleksiyonun tamamını okumak her çalışmada yüzlerce okuma harcıyor,
   günlük ücretsiz Firestore kotasını (50.000 okuma) boş yere tüketiyordu. */
async function eskiHaberleriTemizle(db){
  const esikMs = Date.now() - HABER_SAKLAMA_GUNU * BIR_GUN_MS;
  const esikler = [new Date(esikMs).toISOString(), new Date(esikMs)]; // tarih metin ya da Timestamp olabilir
  const sorgular = ['tarih', 'eklenmeTarihi'].flatMap(alan => esikler.map(e => db.collection('oy_haberler').where(alan, '<', e).get()));
  const adaylar = new Map();
  (await Promise.all(sorgular)).forEach(snap => snap.docs.forEach(d => adaylar.set(d.id, d)));
  const eski = [...adaylar.values()].filter(d => {
    const ms = haberTarihiMs(d.data().tarih || d.data().eklenmeTarihi);
    return Number.isFinite(ms) && ms < esikMs;
  });
  if(!eski.length){
    console.log(`Haber saklama: ${HABER_SAKLAMA_GUNU} günden eski kayıt yok.`);
    return 0;
  }
  for(let i = 0; i < eski.length; i += 400){
    const batch = db.batch();
    eski.slice(i, i + 400).forEach(doc => batch.delete(doc.ref));
    await batch.commit();
  }
  console.log(`Haber saklama: ${eski.length} adet ${HABER_SAKLAMA_GUNU} günden eski kayıt silindi.`);
  return eski.length;
}

/* ---------- basit RSS 2.0 / Atom ayrıştırıcı (ekstra bağımlılık yok) ---------- */
function xmlDecode(s){
  if(!s) return '';
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    // YENİ (kök sebep): WordPress başlıklarında akıllı tırnak/kesme işareti
    // gibi karakterler &#8220; &#8221; &#8217; &#160; şeklinde SAYISAL HTML
    // varlığı olarak geliyor. Eskiden sadece &amp;/&lt;/&gt;/&quot;/&#39;
    // sabit listesi çözülüyordu, bu yüzden başlıklar "DANIŞTAY&#8217;DAN"
    // gibi ham haliyle ekrana düşüyordu. Artık TÜM sayısal varlıklar
    // (&#123; decimal ve &#x7B; hex) genel olarak çözülüyor.
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')
    .replace(/&quot;/g,'"').replace(/&apos;/g,"'")
    .replace(/&nbsp;/g,' ')
    .trim();
}

function stripTags(s){ return xmlDecode(s).replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim(); }

/* YENİ: Bazı WP tabanlı kaynaklar (ör. Eğitimge) her description'ın sonuna
   "... yazısı ilk önce <Site Adı> üzerinde ortaya çıktı." şeklinde sabit bir
   eklenti imzası ekliyor. Kısa özetli haberlerde bu cümle 400 karakterlik
   kesme sınırına takılmadan özete karışabiliyor — temizliyoruz. Site adı
   kaynaktan kaynağa değiştiği için genel bir kalıp kullanıyoruz. */
function eklentiImzasiniTemizle(metin){
  return metin.replace(/\s*yazısı ilk önce .*? üzerinde ortaya çıktı\.?\s*$/i, '').trim();
}

/* YENİ: RSS öğesinden manşet görselini çıkarır. Sırayla dener:
   1) <enclosure url="..." type="image/..."> (RSS 2.0 standardı)
   2) <media:content url="..."> / <media:thumbnail url="..."> (bazı beslemeler)
   3) description/content HTML'i içine gömülü ilk <img src="..."> */
function gorselAl(blok){
  let m = blok.match(/<enclosure[^>]*\surl=["']([^"']+)["'][^>]*>/i);
  if(m && /\.(jpe?g|png|gif|webp)(\?|$)/i.test(m[1])) return xmlDecode(m[1]);
  m = blok.match(/<media:(?:content|thumbnail)[^>]*\surl=["']([^"']+)["'][^>]*>/i);
  if(m) return xmlDecode(m[1]);
  const govde = etiketAl(blok, 'description') || etiketAl(blok, 'content') || etiketAl(blok, 'content:encoded') || '';
  m = xmlDecode(govde).match(/<img[^>]*\ssrc=["']([^"']+)["']/i);
  if(m) return m[1];
  return '';
}

function etiketAl(blok, etiket){
  const re = new RegExp('<' + etiket + '(?:\\s[^>]*)?>([\\s\\S]*?)<\\/' + etiket + '>', 'i');
  const m = blok.match(re);
  return m ? m[1] : '';
}

function tarihiIsoYap(ham){
  if(!ham) return new Date().toISOString();
  const d = new Date(ham);
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function parseFeedItems(xml){
  let bloklar = xml.match(/<item[\s\S]*?<\/item>/gi);
  if(!bloklar || !bloklar.length) bloklar = xml.match(/<entry[\s\S]*?<\/entry>/gi) || [];

  const items = [];
  for(const blok of bloklar){
    const baslikHam = etiketAl(blok, 'title');
    let link = etiketAl(blok, 'link');
    if(!link || /^\s*$/.test(link)){
      const hrefMatch = blok.match(/<link[^>]*href=["']([^"']+)["']/i);
      link = hrefMatch ? hrefMatch[1] : '';
    }
    // YENİ: <guid> (RSS 2.0) / <id> (Atom) — bazı kaynaklarda <link> her
    // taramada değişen bir yönlendirme/oturum parametresi taşıyabiliyor,
    // ama guid/id kalıcı bir kimliktir. Varsa dedup'ta linkten önce bunu
    // kullanıyoruz (bkz. main() içindeki guidAnahtari kontrolü).
    const guidHam = etiketAl(blok, 'guid') || etiketAl(blok, 'id') || '';
    const tarihHam = etiketAl(blok, 'pubDate') || etiketAl(blok, 'updated') || etiketAl(blok, 'published') || '';
    const ozetHam = etiketAl(blok, 'description') || etiketAl(blok, 'summary') || etiketAl(blok, 'content') || '';

    const baslik = stripTags(baslikHam);
    const linkTemiz = xmlDecode(link).trim().split('?')[0]; // utm parametrelerini at, dedup daha sağlıklı olsun
    const guid = xmlDecode(guidHam).trim();
    if(!baslik || !linkTemiz) continue;

    items.push({
      baslik,
      link: linkTemiz,
      guid,
      tarih: tarihiIsoYap(tarihHam),
      ozet: eklentiImzasiniTemizle(stripTags(ozetHam)).slice(0, 400),
      resimUrl: gorselAl(blok)
    });
  }
  return items;
}

/* Secret'a kopyala-yapıştır sırasında fazladan karakter/satır eklenmiş
   olabilir (ör. JSON'ın sonuna kazara bir şey daha yapışmış). Önce ham
   metni doğrudan ayrıştırmayı dene; olmazsa ilk '{' ile son '}' arasını
   kırpıp tekrar dene. İkisi de olmazsa anlaşılır bir hata mesajı bas. */
function serviceAccountJsonAyristir(ham){
  if(!ham) return null;
  const metin = ham.trim();
  try{
    return JSON.parse(metin);
  }catch(ilkHata){
    const basla = metin.indexOf('{');
    const bitis = metin.lastIndexOf('}');
    if(basla !== -1 && bitis > basla){
      try{
        return JSON.parse(metin.slice(basla, bitis + 1));
      }catch(ikinciHata){
        console.error('FIREBASE_SERVICE_ACCOUNT geçerli bir JSON değil.');
        console.error('Muhtemel sebep: secret içeriğine fazladan karakter/satır karışmış (kopyala-yapıştır hatası).');
        console.error('İlk hata:', ilkHata.message);
        console.error('İkinci deneme hatası:', ikinciHata.message);
        throw ikinciHata;
      }
    }
    console.error('FIREBASE_SERVICE_ACCOUNT içinde { } bulunamadı — secret boş veya tamamen bozuk olabilir.');
    throw ilkHata;
  }
}

/* Beslemedeki maddelerden bu kaynakta zaten kayıtlı olanları bulur. Kaynağın bütün geçmişi yerine yalnız
   beslemedeki (en fazla 20) link, guid ve başlık sorgulanır; okuma sayısı eşleşen kayıt kadardır. */
async function mevcutKayitlariBul(db, kaynakAdi, items){
  const bulunan = new Map();
  const ara = async (alan, degerler) => {
    const liste = [...new Set(degerler.filter(Boolean))];
    for(let i = 0; i < liste.length; i += 30){ // Firestore 'in' sınırı 30
      const snap = await db.collection('oy_haberler').where(alan, 'in', liste.slice(i, i + 30)).get();
      snap.docs.forEach(d => { if(d.data().kaynakAdi === kaynakAdi) bulunan.set(d.id, d.data()); });
    }
  };
  await ara('link', items.map(x => x.link));
  const linkler = new Set([...bulunan.values()].map(x => x.link));
  const kalan = items.filter(x => !linkler.has(x.link));
  await ara('guid', kalan.map(x => x.guid));
  const guidler = new Set([...bulunan.values()].map(x => x.guid).filter(Boolean));
  await ara('baslik', kalan.filter(x => !guidler.has(x.guid)).map(x => x.baslik));
  return [...bulunan.values()];
}

/* ---------- ana akış ---------- */
async function main(){
  const json = process.env.FIREBASE_SERVICE_ACCOUNT;
  if(!json){
    console.error('FIREBASE_SERVICE_ACCOUNT secret eksik!');
    process.exit(1);
  }

  const serviceAccount = serviceAccountJsonAyristir(json);
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  const db = admin.firestore();

  // Kullanıcının haber saklama politikası: yalnız son 10 gün tutulur (30.12.2026).
  // Temizlik kaynak kontrolünden ÖNCE yapılır; aktif kaynak olmasa bile eski
  // kayıtlar bir sonraki saatlik çalışmada cihazlardan da düşecek şekilde silinir.
  await eskiHaberleriTemizle(db);

  const kaynakSnap = await db.collection('oy_haberKaynaklari').get();
  const tumKaynaklar = kaynakSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  // DÜZELTME: Aktif ama URL'si boş/eksik olan kaynaklar önceden SESSİZCE
  // filtreleniyordu (hiç log satırı yazmadan) — bu yüzden "bir kaynak hiç
  // taranmıyor" durumu fark edilmesi çok zor bir hataya dönüşüyordu.
  // Artık böyle bir kaynak varsa açıkça uyarı basılıyor.
  tumKaynaklar.forEach(k => {
    if(k.aktif !== false && !k.url){
      console.warn(`⚠️ "${k.ad || k.id}" AKTİF ama URL alanı BOŞ — bu kaynak taranamıyor. Kaynak Yönetimi'nden düzenleyip URL girin.`);
    }
  });
  const kaynaklar = tumKaynaklar.filter(k => k.aktif !== false && k.url);

  // YENİ (teşhis): Ders Listesi'nde yaşadığımız "aynı kayıt yanlışlıkla iki
  // kez eklenmiş" sorununun bir benzeri Kaynak Yönetimi'nde de olabilir mi
  // diye kontrol — aynı ad veya aynı URL'e sahip birden fazla aktif kaynak
  // varsa açıkça uyar (ikisi de aynı haberleri ayrı ayrı işleyip birbirini
  // "yeni" sanmasına yol açabilir).
  const adSayaci = {}, urlSayaci = {};
  kaynaklar.forEach(k => {
    adSayaci[k.ad] = (adSayaci[k.ad] || 0) + 1;
    urlSayaci[k.url] = (urlSayaci[k.url] || 0) + 1;
  });
  Object.entries(adSayaci).forEach(([ad, sayi]) => {
    if(sayi > 1) console.warn(`⚠️ "${ad}" adında AKTİF ${sayi} ayrı kaynak kaydı var — Kaynak Yönetimi'nden kontrol edin.`);
  });
  Object.entries(urlSayaci).forEach(([url, sayi]) => {
    if(sayi > 1) console.warn(`⚠️ Aynı URL'e (${url}) sahip AKTİF ${sayi} ayrı kaynak kaydı var — Kaynak Yönetimi'nden kontrol edin.`);
  });

  if(kaynaklar.length === 0){
    console.log('Aktif kaynak yok (Kaynak Yönetimi ekranından ekleyin).');
    return;
  }

  // DÜZELTME (kök sebep): Dedup kontrolü eskiden TÜM kaynaklar birleşik
  // "en yeni 600 haber" penceresine bakıyordu. Sık/güncel tarihli yayın
  // yapan bir kaynak bu pencereyi doldurunca, nadiren güncellenen bir
  // kaynağın (ör. yaz tatilinde haber üretmeyen bir okul/il MEB sitesi)
  // haftalar önce eklenmiş haberleri pencereden düşüyor, kod bunları
  // "daha önce görmedim" sanıp TEKRAR ekliyor ve TEKRAR bildirim
  // gönderiyordu (aynı ~15 haber saatte bir "yeni" görünüyordu). Artık her
  // kaynağın "daha önce eklendi mi" kontrolü SADECE KENDİ geçmişine bakıyor.
  const baslikAnahtariUret = (kaynakAdi, baslik) =>
    `${kaynakAdi || ''}|${(baslik || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim()}`;

  const yeniHaberler = []; // {kaynak, item}

  for(const kaynak of kaynaklar){
    try{
      // YENİ (teşhis): "Elazığ Meb Duyurular" gibi bazı kaynaklarda dedup
      // hâlâ başarısız oluyor — kaynak adı ile ilgili görünmeyen bir
      // uyuşmazlık (fazladan boşluk/karakter, aynı isimde iki ayrı kaynak
      // kaydı, ya da benzeri) olup olmadığını görmek için ayrıntılı log.
      console.log(`--- [TEŞHİS] Kaynak: id=${kaynak.id} ad=${JSON.stringify(kaynak.ad)} url=${kaynak.url}`);

      const res = await fetch(kaynak.url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; KorukOkulRSSBot/1.0)' }
      });
      if(!res.ok){ console.warn(`Kaynak alınamadı (HTTP ${res.status}): ${kaynak.ad}`); continue; }
      const xml = await res.text();
      const items = parseFeedItems(xml).slice(0, 20); // her kaynaktan en fazla 20 madde işlenir

      const guncel = items.filter(it => sonBirAyIcindeMi(it.tarih));
      const mevcut = await mevcutKayitlariBul(db, kaynak.ad, guncel);
      console.log(`[TEŞHİS] "${kaynak.ad}": beslemedeki ${guncel.length} güncel maddenin ${mevcut.length} kaydı Firestore'da var`);
      const mevcutLinkler = new Set(mevcut.map(d => (d.link || '').split('?')[0]).filter(Boolean));
      // guid varsa en güvenilir dedup anahtarıdır (linkten bağımsız, kalıcı kimlik).
      const mevcutGuidler = new Set(mevcut.map(d => d.guid || '').filter(Boolean));
      // Bazı kaynaklar aynı haberi her taramada FARKLI bir link ile verebiliyor; başlık eşleşmesi ek güvenlik katmanı.
      const mevcutBaslikAnahtarlari = new Set(mevcut.map(d => baslikAnahtariUret(d.kaynakAdi, d.baslik)));

      let yeniSayisi = 0, eskiAtlanan = 0;
      for(const it of items){
        // Kaynak beslemesi eski maddeleri aylarca tutsa bile, saklama süresini
        // aşan haberler Firestore'a yeniden eklenmez ve push bildirimi üretmez.
        if(!sonBirAyIcindeMi(it.tarih)){
          eskiAtlanan++;
          continue;
        }
        const baslikAnahtari = baslikAnahtariUret(kaynak.ad, it.baslik);
        const guidEslesti = it.guid && mevcutGuidler.has(it.guid);
        const linkEslesti = mevcutLinkler.has(it.link);
        const baslikEslesti = mevcutBaslikAnahtarlari.has(baslikAnahtari);
        if(guidEslesti || linkEslesti || baslikEslesti) continue;
        // YENİ (teşhis): "yeni" sayılan her madde için linki logla — bir
        // sonraki run'da bu link mevcutLinkler'de neden yokmuş görebilelim.
        console.log(`[TEŞHİS] YENİ sayıldı -> link=${it.link} guid=${it.guid || '(yok)'} baslik=${JSON.stringify(it.baslik)}`);
        if(it.guid) mevcutGuidler.add(it.guid);
        mevcutLinkler.add(it.link); // aynı çalışma içinde tekrar eklenmesin
        mevcutBaslikAnahtarlari.add(baslikAnahtari);
        yeniHaberler.push({ kaynak, item: it });
        yeniSayisi++;
      }
      console.log(`${kaynak.ad}: ${items.length} madde tarandı, ${yeniSayisi} yeni, ${eskiAtlanan} adet ${HABER_SAKLAMA_GUNU} günden eski madde atlandı.`);
    }catch(err){
      if(kotaDolduMu(err)) throw err; // kota doluyken diğer kaynakları denemek boşuna
      console.error(`Kaynak hatası (${kaynak.ad}):`, err.message);
    }
  }

  if(yeniHaberler.length === 0){
    console.log('Yeni haber yok.');
    return;
  }

  // Cihazlar haberler yazılmadan ÖNCE okunur: okuma başarısız olursa hiçbir şey yazılmaz ve sonraki çalışma
  // haberleri bildirimiyle birlikte ekler (eskiden haber ekleniyor, bildirimi hiç gitmiyordu).
  const cSnap = await db.collection('oy_cihazTokenleri').get();

  // Firestore batch limiti 500 — 400'lük parçalar halinde yaz (güvenli pay)
  for(let i = 0; i < yeniHaberler.length; i += 400){
    const parca = yeniHaberler.slice(i, i + 400);
    const batch = db.batch();
    parca.forEach(({ kaynak, item }) => {
      const ref = db.collection('oy_haberler').doc();
      batch.set(ref, {
        baslik: item.baslik,
        ozet: item.ozet,
        link: item.link,
        guid: item.guid || '',
        kaynakAdi: kaynak.ad,
        kategori: kaynak.kategori || 'Genel',
        tarih: item.tarih,
        resimUrl: item.resimUrl || '',
        manuel: false,
        // Damgasız tek kayıt bile cihazların bütün listeyi baştan indirmesine yol açar.
        guncellenmeTarihi: admin.firestore.Timestamp.now()
      });
    });
    await batch.commit();
  }
  console.log(`${yeniHaberler.length} yeni haber eklendi.`);
  // Değişim işareti (js/core/core.js): açık cihazlar yalnız yeni haberleri hemen çeker. Yazılamazsa haberler 3 saatlik kontrolde gelir.
  try{
    await db.collection('oy_senkron').doc('degisim').set({ r: { haberler: admin.firestore.FieldValue.increment(1) }, s: { haberler: 'rss' } }, { merge: true });
  }catch(err){ console.error('Değişim işareti yazılamadı:', err.message); }

  await bildirimGonder(db, yeniHaberler, cSnap);
}

/* ---------- kategori + cihaz saatine göre FCM bildirimi ---------- */
async function bildirimGonder(db, yeniHaberler, cSnap){
  const cihazlar = cSnap.docs.map(d => {
    const v = d.data();
    return {
      id: d.id,
      token: v.token,
      kategoriler: v.kategoriler,
      bildirimSaatBaslangic: v.bildirimSaatBaslangic,
      bildirimSaatBitis: v.bildirimSaatBitis
    };
  });
  if(cihazlar.length === 0){ console.log('Kayıtlı cihaz yok, bildirim atlanıyor.'); return; }

  // Spam'i önlemek için kategori bazında tek özet bildirim gönderilir
  const kategoriGruplari = {};
  yeniHaberler.forEach(({ kaynak, item }) => {
    const kat = kaynak.kategori || 'Genel';
    (kategoriGruplari[kat] = kategoriGruplari[kat] || []).push(item);
  });

  const gecersiz = new Set();
  const saat = turkiyeSaatiHHMM();
  console.log(`Haber bildirim saati (Europe/Istanbul): ${saat}`);

  for(const kat of Object.keys(kategoriGruplari)){
    const haberler = kategoriGruplari[kat];
    // Tercih boş/yoksa (opt-out) TÜM kategorilerden bildirim alır. Saat aralığı
    // kaydedilmiş cihazlarda ayrıca o anın seçilen pencere içinde olması gerekir.
    const kategoriUygunCihazlar = cihazlar.filter(c =>
      c.token && (!Array.isArray(c.kategoriler) || c.kategoriler.length === 0 || c.kategoriler.includes(kat))
    );
    const hedefCihazlar = kategoriUygunCihazlar.filter(c => bildirimSaatiUygunMu(c, saat));
    const hedefTokenler = hedefCihazlar.map(c => c.token);
    const saatDisi = kategoriUygunCihazlar.length - hedefCihazlar.length;

    if(saatDisi > 0){
      console.log(`Bildirim saat dışında olduğu için susturuldu (${kat}): ${saatDisi} cihaz`);
    }
    if(hedefTokenler.length === 0) continue;

    const baslik = haberler.length === 1 ? `📰 ${kat}` : `📰 ${kat} — ${haberler.length} yeni haber`;
    const govde = haberler.length === 1 ? haberler[0].baslik : haberler.slice(0, 3).map(h => h.baslik).join(' • ');

    try{
      const res = await admin.messaging().sendEachForMulticast({
        tokens: hedefTokenler,
        // DÜZELTME: 'notification' alanı kaldırıldı (bkz. check-and-notify.js
        // ile aynı sebep — arka planda Android'in kendi otomatik gösterimini
        // tetikleyip özel okul logosunu atlıyordu). Ayrıca 'baslik'/'icerik'
        // alanları hiç gönderilmiyordu — OkulFirebaseMessagingService.java
        // bunları okuyor, eksik olunca bildirim boş/varsayılan çıkıyordu.
        data: { kategori: 'haberler', baslik, icerik: govde }
      });
      res.responses.forEach((r, i) => {
        if(!r.success){
          const kod = (r.error && r.error.code) || '';
          if(kod.includes('not-registered') || kod.includes('invalid-registration')) gecersiz.add(hedefTokenler[i]);
        }
      });
      console.log(`Bildirim gönderildi (${kat}): ${res.successCount}/${hedefTokenler.length}`);
    }catch(err){
      console.error(`FCM hatası (${kat}):`, err.message);
    }
  }

  for(const t of gecersiz){
    const doc = cihazlar.find(c => c.token === t);
    if(doc) await db.collection('oy_cihazTokenleri').doc(doc.id).delete();
  }
}

/* Günlük ücretsiz Firestore kotası dolmuş mu (kota her gün Türkiye saatiyle 10.00-11.00'de sıfırlanır) */
function kotaDolduMu(err){ return err?.code === 8 || /RESOURCE_EXHAUSTED|Quota exceeded/i.test(String(err?.message || err)); }

module.exports = { gecerliSaatMi, turkiyeSaatiHHMM, bildirimSaatiUygunMu, eskiHaberleriTemizle, mevcutKayitlariBul, kotaDolduMu };

if(require.main === module){
  main().catch(err => {
    if(kotaDolduMu(err)){
      // Betikte hata yok; yazılmayan haberleri kota açılınca sonraki çalışma ekler. Uyarı, çalışmanın özetinde görünür.
      console.log('::warning title=Firestore günlük kotası doldu::Haber taraması bu saat yapılamadı. Kota sıfırlanınca kendiliğinden sürer.');
      process.exit(0);
    }
    console.error(err); process.exit(1);
  });
}
