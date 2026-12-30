/* Tek seferlik bakım: guncellenmeTarihi olmayan kayıtlara, belgenin sunucudaki son yazılma zamanını ekler (başka alana dokunmaz).
   Neden: artımlı eşitleme (js/core/core.js collectionDeltaReady) yalnız bütün kayıtları damgalı listelerde çalışır; tek damgasız kayıt listenin
   tamamını her kontrolde yeniden indirtir. Metin damgalar da geçerlidir, değiştirilmez.
   UYGULA=evet verilmezse yalnız sayar. GitHub Actions: "Eksik damgaları tamamla". */
const fs = require('fs'), path = require('path');
const admin = require('firebase-admin');
/* Sohbetlerde bu alan son iletinin zamanı olarak sıralamada kullanılır; cihaz ve işaret belgeleri eşitlenen liste değildir. */
const ATLA = new Set(['oy_konusmalar', 'oy_mesajlar', 'oy_cihazTokenleri', 'oy_senkron', 'oy_kullaniciTercihleri']);
const damgaVar = v => { if(v == null || v === '') return false; const t = typeof v.toMillis === 'function' ? v.toMillis() : new Date(v).getTime(); return Number.isFinite(t) && t > 0; };

async function main(){
  const uygula = process.env.UYGULA === 'evet';
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  const db = admin.firestore(), hata = [];
  let toplam = 0, yazilan = 0, okunan = 0;
  /* Yalnız uygulamanın eşitlediği koleksiyonlar (js/firebase-init.js COL). */
  const col_ = /const COL = \{([\s\S]*?)\n\};/.exec(fs.readFileSync(path.join(__dirname, '../js/firebase-init.js'), 'utf8'))[1];
  const adlar = [...new Set([...col_.matchAll(/'(oy_\w+)'/g)].map(m => m[1]))].filter(x => !ATLA.has(x));
  if(adlar.length < 50) throw new Error('Koleksiyon listesi okunamadı.');
  for(const col of adlar.map(x => db.collection(x))){
    const snap = await col.select('guncellenmeTarihi').get();
    okunan += snap.size;
    const eksik = snap.docs.filter(d => !damgaVar(d.get('guncellenmeTarihi')));
    if(!eksik.length) continue;
    toplam += eksik.length;
    console.log(`${col.id}: ${snap.size} kayıt, ${eksik.length} damgasız`);
    if(!uygula) continue;
    const w = db.bulkWriter();
    w.onWriteError(e => e.failedAttempts < 3 && e.code !== 9 && e.code !== 5);
    // lastUpdateTime: okuduktan sonra başkası yazdıysa dokunulmaz (o yazma zaten damgalıdır).
    eksik.forEach(d => { w.update(d.ref, { guncellenmeTarihi: d.updateTime }, { lastUpdateTime: d.updateTime }).then(() => { yazilan++; }, e => hata.push(`${d.ref.path}: ${e.message}`)); });
    await w.close();
  }
  console.log(`${okunan} kayıt okundu, ${toplam} damgasız, ${yazilan} tamamlandı, ${hata.length} atlandı.`);
  hata.slice(0, 20).forEach(x => console.log('  ' + x));
}
main().catch(e => { console.error(e.message || e); process.exit(1); });
