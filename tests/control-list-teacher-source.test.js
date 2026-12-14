/* Kontrol Listeleri: maddeyi kimin yapacağı okul verisinden canlı çözülür (okul-gorevleri.js);
   ek/hariç kişilerin adı silinmiş kayıtlar için saklanır, eski hedefTip kayıtları okunur, eski sürümler için uyumlu alanlar yazılır. */
const fs=require('fs'),assert=require('assert');
const src=fs.readFileSync('js/modules/tools.js','utf8');
const has=(t,m)=>assert(src.includes(t),m);

has("const teacherRows=()=>{const merged=new Map();for(const row of [...arr('ogretmenler'),...(global.DeviceData?.list?.('ogretmenler')||[])])",'Öğretmen kaynağı AppStore + DeviceData birleşimini kullanmalı.');
has("function teacherName(id,fallback='')",'Silinmiş öğretmen için kayıtlı ad geri dönüşü bulunmalı.');
has("function recordTeacherName(row,id)",'Bağlı evrak kayıtlarındaki tarihsel öğretmen adı desteklenmeli.');

/* hedef: tek kaynak */
has("function itemHedef(item){return OG()?.normalize?.(item)",'Madde hedefi OkulGorevleri.normalize ile okunmalı (eski hedefTip dahil).');
has("return OG()?.kapsar?.(itemHedef(item),tid)",'Öğretmenin maddeyi görmesi OkulGorevleri.kapsar ile çözülmeli.');
assert(!/teacherStages|gorevYeriKademeleri/.test(src),'Kademe personel kaydından okunmamalı; öğretmen kartı ve sınıflar okul-gorevleri.js içinde çözülür.');
has("function teamState(item,comp)",'Yönetici görünümünde görevli öğretmenler ve işaretleyenler hesaplanmalı.');
has("teacherName(id,hedef.adlar?.[id]||'')",'Ek / hariç kişilerin adı silinmiş kayıtlar için saklanmalı.');
has("hedef:yeniHedef,...uyumlu",'Yeni hedef ve eski sürümlerin okuyacağı hedefTip alanları birlikte yazılmalı.');
has("teacherName(id,snapshots?.[id]||'')",'Seçicide kaydı silinmiş ama seçili kişi saklanan adla görünmeli.');
has("function assignModal(list)",'Görev dağılımı ekranı bulunmalı.');

/* veri hazırlığı */
has("if(typeof SyncEngine.pull==='function')await SyncEngine.pull(hydrated)",'Kontrol listeleri açılırken kaynaklar güncel remote snapshot ile yenilenmeli.');
has("['kontrolListeleri','ogretmenler','siniflar','kurulKomisyonlar','okulBilgileri']",'Görevli çözümü için sınıflar, kurullar ve okul bilgileri hydrate edilmeli.');
has("'data.siniflar','data.kurulKomisyonlar','data.okulBilgileri'",'Sınıf/kurul/okul bilgisi değişince liste yeniden çizilmeli.');

/* ŞÖK / Rehberlik bağlı kayıtları */
has("function canonicalTeacherClasses(ids)",'ŞÖK/Rehberlik sınıfı siniflar kaydındaki öğretmen-sınıf bağlantısından çözülmeli.');
has("const canonical=canonicalTeacherClasses(ids);if(canonical.length)return canonical.join(', ')",'ŞÖK/Rehberlik kayıtlarında güncel öğretmen sınıfı kullanılmalı.');

/* yükleme */
const loader=fs.readFileSync('js/app-loader.js','utf8');
assert(/define\('tools',\[[^\]]*js\/modules\/okul-gorevleri\.js[^\]]*js\/modules\/tools\.js/.test(loader),'okul-gorevleri.js tools.js’ten önce yüklenmeli.');
assert(/define\('dashboard',\[[^\]]*js\/modules\/okul-gorevleri\.js[^\]]*js\/modules\/dashboard\.js/.test(loader),'okul-gorevleri.js dashboard.js’ten önce yüklenmeli (hatırlatmalar).');
assert(fs.readFileSync('service-worker.js','utf8').includes('./js/modules/okul-gorevleri.js?v='),'okul-gorevleri.js çevrimdışı önbelleğe alınmalı.');
console.log('Kontrol listesi görevli kaynağı regresyon testi başarılı.');
/* aynı kaynak: pano hatırlatmaları ve Evrak Teslim */
assert(fs.readFileSync('js/modules/dashboard.js','utf8').includes('const G=window.OkulGorevleri;return G?G.kapsar(G.normalize(item),id):true'),'Pano hatırlatmaları kontrol listesi hedefini okul-gorevleri.js ile çözmeli.');
assert(/kademeFiiliListesi/.test(fs.readFileSync('js/modules/dashboard.js','utf8'))===false,'Tanımsız kademeFiiliListesi kullanılmamalı.');
assert(fs.readFileSync('js/modules/evrak-teslim.js','utf8').includes('global.OkulGorevleri?.setler?.()'),'Evrak Teslim kimden kümeleri okul-gorevleri.js’ten gelmeli.');
console.log('Pano + Evrak Teslim aynı kaynak: OK');
