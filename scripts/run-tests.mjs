#!/usr/bin/env node
/* Tüm tests/*.test.js dosyalarını çalıştırır.
   - Firebase emülatör paketi yoksa (@firebase/rules-unit-testing) o testler "atlandı" sayılır.
   - tests/known-failing.txt içindeki testler bilinen eski başarısızlıklardır: yalnız YENİ bozulmalar çıkış kodunu 1 yapar.
   - Bilinen testlerden biri düzelirse bildirir; listeden silmek için: node scripts/run-tests.mjs --update-baseline */
import {readdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const dir='tests',baseFile='tests/known-failing.txt';
const hasEmu=(()=>{try{require.resolve('@firebase/rules-unit-testing');return true}catch(_){return false}})();
const known=new Set(existsSync(baseFile)?readFileSync(baseFile,'utf8').split('\n').map(s=>s.trim()).filter(Boolean):[]);
const only=process.argv.find(a=>a.startsWith('--only='))?.slice(7);
const files=readdirSync(dir).filter(f=>f.endsWith('.test.js')&&(!only||f.includes(only))).sort();
const res={ok:[],skipped:[],newFail:[],knownFail:[],fixed:[]};
for(const f of files){
 const r=spawnSync(process.execPath,[`${dir}/${f}`],{encoding:'utf8',timeout:90000});
 const out=(r.stdout||'')+(r.stderr||'');
 if(r.status===0){(known.has(f)?res.fixed:res.ok).push(f);continue}
 if(!hasEmu&&/@firebase\/rules-unit-testing/.test(out)){res.skipped.push(f);continue}
 (known.has(f)?res.knownFail:res.newFail).push(f);
}
console.log(`geçti: ${res.ok.length} · atlandı (emülatör yok): ${res.skipped.length} · bilinen başarısız: ${res.knownFail.length} · YENİ başarısız: ${res.newFail.length}`);
if(res.fixed.length)console.log('Düzelmiş (known-failing.txt\'den silin):\n  '+res.fixed.join('\n  '));
if(process.argv.includes('--update-baseline')){writeFileSync(baseFile,[...res.knownFail,...res.newFail].sort().join('\n')+'\n');console.log('known-failing.txt güncellendi.');process.exit(0)}
if(res.newFail.length){console.log('YENİ başarısız testler:\n  '+res.newFail.join('\n  '));process.exit(1)}
