/* Anasayfa (masaüstü): yemek veya nöbet kartı yoksa diğeri boş sütun bırakmadan ana alanı kaplar. */
const assert=require('assert'),css=require('./helpers/design-css.js')();
const need=[
 ':not(:has(>[data-home-section="food-menu"]))>:is([data-home-section="duty"],[data-home-section="today-duty"]){grid-column:1/-1}',
 ':not(:has(>[data-home-section="food-menu"]))>:is([data-home-section="duty"],[data-home-section="today-duty"]){grid-column:1/3}',
 ':not(:has(>:is([data-home-section="duty"],[data-home-section="today-duty"])))>[data-home-section="food-menu"]{grid-column:1/3}'];
for(const n of need)assert(css.includes(n),'Eksik kural: '+n.slice(0,70));
console.log('home-no-empty-column: OK');
