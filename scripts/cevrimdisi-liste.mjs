#!/usr/bin/env node
/* data/cevrimdisi.json: servis çalışanının kurulumda almadığı, çevrimdışı kullanım için boş zamanda indirilecek uygulama varlıkları.
 *   node scripts/cevrimdisi-liste.mjs          yazar
 *   node scripts/cevrimdisi-liste.mjs --denetle  dosya güncel değilse hata verir (tests/cevrimdisi.test.js) */
import {execSync} from 'node:child_process';import fs from 'node:fs';
const sw=new Set([...fs.readFileSync('service-worker.js','utf8').matchAll(/'\.\/([^'?]*)/g)].map(m=>m[1]));
const l=execSync('git ls-files -co --exclude-standard assets data css js',{maxBuffer:1<<26}).toString().split('\n')
 .filter(f=>f&&fs.existsSync(f)&&!sw.has(f)&&!/\.(md|txt|py)$/i.test(f)&&f!=='data/cevrimdisi.json'&&f!=='assets/guide/Koruk_Asistan_Kullanim_Kilavuzu.pdf').sort();
const yeni=JSON.stringify(l),yol='data/cevrimdisi.json';
if(process.argv.includes('--denetle')){if(!fs.existsSync(yol)||fs.readFileSync(yol,'utf8')!==yeni){console.error('data/cevrimdisi.json güncel değil: node scripts/cevrimdisi-liste.mjs');process.exit(1)}}
else{fs.writeFileSync(yol,yeni);console.log(l.length,'dosya',Math.round(l.reduce((a,f)=>a+fs.statSync(f).size,0)/1024),'KB')}
