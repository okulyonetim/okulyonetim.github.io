/* Durum süzgeci çipleri / özet sayaç kartları kaldırıldı (Aylık işler, Kontrol listeleri, BEP planı, Sosyal kulüpler, Belirli günler, Evrak, Taşıma). Geri gelmesin. */
const fs=require('fs'),assert=require('assert');
for(const f of ['management','tools','rubric-settings-core','documents','transport']){
 const s=fs.readFileSync('js/modules/'+f+'.js','utf8');
 assert(!s.includes('Durum süzgeci')&&!s.includes('class="kcl-overview"')&&!/data-(pj|kcz|kkl-l|evrak|service)-?filter/.test(s),f+'.js içinde durum süzgeci çipi kalmamalı.');
}
console.log('no-status-filter-chips: OK');
