const fs=require('fs');
const assert=require('assert');

const core=fs.readFileSync('js/core/core.js','utf8');
const optimized=fs.readFileSync('js/core/read-optimized-sync.js','utf8');
const firebaseInit=fs.readFileSync('js/firebase-init.js','utf8');

assert(core.includes("options?.force||options?.manual||options?.bootstrap"),
  'Bootstrap/force seçenekleri ALL_SYNC_TYPES yolunu açmalı.');
assert(/function sync\(types,options=\{\}\)\{.*?const names=syncNames\(types,options\).*?const baseline=revisionSnapshot\(names\);await flushWrites\(\);return pull\(names,\{\.\.\.options,baseline\}\)/s.test(core),
  'sync() options değerlerini pull() katmanına iletmeli.');
assert(core.includes('function revisionSnapshot(types){return Object.fromEntries((types||[]).map(type=>[type,dataRevision(type)]))}'),
  'sync kontrol seçenekleri revision snapshot içine sızmamalı.');
assert(core.includes("scheduleSync(250,{bootstrap:true})"),
  'İlk başarılı bootstrap çekirdek senkronizasyonunu başlatmalı.');

assert(optimized.includes("'ogrenciler'"),
  'Read-optimized kritik koleksiyonlarda öğrenciler bulunmalı.');
assert(optimized.includes("global.addEventListener('koruk:store-change'"),
  'Oturum sonradan geldiğinde ilk senkronizasyon yeniden tetiklenmeli.');
assert(/const missing=await missingTypes\(\);\s*if\(!missing\.length\)return false;\s*await global\.SyncEngine\.sync\(missing,\{force:true\}\)/.test(optimized),
  'Açılışta yalnız cihazda bulunmayan tipler zorla çekilmeli (hepsi değil: okuma hakkını tüketir).');
assert(/for\(const type of registeredNames\(\)\)/.test(optimized)&&optimized.includes("wanted?.(type)===false"),
  'Eksik denetimi koleksiyonu olmayan ya da hesaba kapalı tipi saymamalı; yoksa hiç tamamlanmaz.');
assert(!/sync\(undefined,\{force:true,full:true\}\)/.test(fs.readFileSync('js/core/app-navigation-behavior.js','utf8')),
  'İlk kurulum eksik kaldı diye her açılışta her şey tam indirilmemeli.');

assert(firebaseInit.includes("CRITICAL_TYPES=['ogretmenler','siniflar','veliler']"),
  'Firestore read guard kritik tip kontrolünü korumalı.');
assert(firebaseInit.includes("if(marker==='__ka_missing__')return false"),
  'Guard eksik cache ile boş cache değerini ayırmalı.');
assert(firebaseInit.includes("if(fresh()&&await criticalCacheReady())return;"),
  'Taze damga yalnız kritik cache hazırsa sync\'i engellemeli.');

console.log('First-login initial sync contract testleri başarılı.');
