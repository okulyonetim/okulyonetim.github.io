/* Anasayfa (masaüstü): kartların sırası ve sütunu kullanıcı ayarıdır; bir sütun boşsa diğeri ana alanı kaplar,
   stil hiçbir bölümü sabit sıraya ya da sütuna bağlamaz. */
const assert=require('assert'),fs=require('fs'),path=require('path'),css=require('./helpers/design-css.js')();
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const web=read('js/core/web-shell.js');
assert(web.includes("sol:!hasSag?'1 / -1'")&&web.includes("sag:!hasSol?'1 / -1'"),'Boş sütun bırakılmamalı.');
assert(!/\.ka-home>\[data-home-section="food-menu"\]\{(order|grid-column)/.test(css),'Yemek kartı stilde sabit yere bağlanmamalı.');
assert(!/\.ka-home[^{}]*\{[^{}]*grid-auto-flow:row dense/.test(css),'Izgara kartların sırasını kendiliğinden değiştirmemeli.');
assert(read('js/app-loader.js').includes('({key,visible,order,column})'),'Sütun seçimi kaydedilmeli.');
assert(read('js/modules/settings.js').includes("column:row.querySelector('[data-card-col]')?.value"),'Ayar ekranındaki sütun okunmalı.');
console.log('home-no-empty-column: OK');
