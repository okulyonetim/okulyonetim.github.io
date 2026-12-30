// Görünüm temaları: her tema dosyası hem açık hem koyu değerleri verir, kurallar yalnız kendi temasında çalışır;
// her sayfa ve menünün üç boyutlu simgesi vardır ve çevrimdışı önbelleğe alınır.
const fs=require('fs'),assert=require('assert'),vm=require('vm');
const oku=f=>fs.readFileSync(f,'utf8');
const gorunum=oku('js/core/gorunum.js'),nav=oku('js/core/app-nav.js'),sw=oku('service-worker.js'),kapak=oku('js/core/sayfa-kapak.js');
for(const h of ['index.html','beta.html']){const t=oku(h);assert(/js\/core\/gorunum\.js\?v=/.test(t)&&/js\/core\/sayfa-kapak\.js\?v=/.test(t),h+': görünüm betikleri yok');assert(t.indexOf('app-nav.js')<t.indexOf('sayfa-kapak.js'),h+': kapak app-nav\'dan sonra gelmeli')}
for(const f of fs.readdirSync('css').filter(x=>/^tema-.*\.css$/.test(x))){
  const ad=f.slice(5,-4),css=oku('css/'+f).replace(/\/\*[\s\S]*?\*\//g,'');
  assert(gorunum.includes(`'${ad}'`),f+': temanın adı gorunum.js listesinde yok');
  assert(sw.includes('./css/'+f+'?v='),f+': önbellek listesinde yok');
  assert(oku('css/design-system.css').includes(f),f+': giriş dosyasında yok');
  assert(css.includes(`html[data-tema="${ad}"][data-theme="dark"]`),f+': koyu görünüm değerleri yok');
  for(const u of css.match(/url\("?\.\.\/[^")]+/g)||[]){const y=u.replace(/url\("?\.\.\//,'').split('?')[0];assert(fs.existsSync(y),f+': eksik görsel '+y);assert(sw.includes(y),f+': görsel önbellekte yok '+y)}
}
const sozluk=ad=>vm.runInNewContext('('+nav.match(new RegExp('const '+ad+'=(\\{[^}]*\\})'))[1]+')');
const S=sozluk('SIMGE_SAYFA'),M=sozluk('SIMGE_MENU');
const sayfalar=[...nav.matchAll(/^  \['([a-z0-9-]+)'/gm)].map(x=>x[1]).filter(x=>x!=='home');
assert(sayfalar.length>80);
for(const id of sayfalar)assert(S[id],'Üç boyutlu simgesi olmayan sayfa: '+id);
for(const k of [...Object.values(S),...Object.values(M)]){const y=`assets/tema/simge/${k}.webp`;assert(fs.existsSync(y),'Eksik simge: '+y);assert(sw.includes('./'+y),'Önbellekte olmayan simge: '+y)}
// Kapak yalnız yazıyı gizler: içinde düğme/alan olan başlık "bos" sayılmaz.
assert(kapak.includes("h.setAttribute('data-kapakli',h.querySelector(DENETIM)?'dolu':'bos')"));
// Sayfadan çıkınca sonradan gelen veri başka sayfanın üstüne çizilmez.
for(const [f,s] of [['evrak-takip','[data-evrak-page]'],['teblig','[data-teblig-page]'],['meeting-schedule','[data-meeting-schedule-page]'],['committees','.ka-committees-page'],['evrak-teslim','[data-evrak-teslim-page]']])assert(oku(`js/modules/${f}.js`).includes(`if(cizildi&&!root.querySelector('${s}')){unmount();return}`),f+': sayfa karışması koruması yok');
// Form düzeni modülün kayıt akışına dokunmaz: alanlara değer yazmaz, sabit düğmeler modülün kendi düğmesini tıklar.
const form=oku('js/core/sayfa-form.js');
assert(form.includes("kaynak[b.dataset.eylem]?.[0]?.click()"));
assert(!/\.value\s*=[^=]/.test(form)&&!/DeviceData|AppStore/.test(form),'Form düzeni veri yazmamalı.');
assert(oku('index.html').indexOf('sayfa-kapak.js')<oku('index.html').indexOf('sayfa-form.js'));
console.log('gorunum-tema ok');
