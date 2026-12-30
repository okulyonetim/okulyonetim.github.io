/* Ana sayfa düğmeleri: Tahtaya Gönder herkeste görünür, toplam 8 düğmeyi aşmaz, yinelenmez. */
const fs=require('fs'),assert=require('assert');
const s=fs.readFileSync('js/modules/dashboard.js','utf8'),i=s.indexOf('const MODUL_SABIT='),j=s.indexOf('const CARD_RENDERERS=',i);
const dene=(rol,yildiz,kapali=[])=>{const tool=(c=>id=>c[id]||(c[id]={id,route:id,label:id}))({}),n={tool,toolAllowed:t=>!kapali.includes(t.id),favorites:()=>yildiz.map(tool),gercek:()=>'',simge:()=>'',icon:()=>''};
 return [...new Function('window','roleKey','esc',s.slice(i,j)+';return modulesSection()')({AppNav:n},()=>rol,String).matchAll(/data-dash-title="([^"]+)"/g)].map(m=>m[1])};
for(const rol of ['ogretmen','idareci']){
 const a=dene(rol,[]);assert.strictEqual(a.length,8);assert.strictEqual(a[4],'tahta');
 const b=dene(rol,['a','b','c','d','e','f','g','h','k']);assert.strictEqual(b.length,8);assert.strictEqual(b[4],'tahta');
 const c=dene(rol,['tahta','a']);assert.strictEqual(c[0],'tahta');assert.strictEqual(c.filter(x=>x==='tahta').length,1);assert.strictEqual(c.length,8);
 assert(!dene(rol,[],['tahta']).includes('tahta'),'Yetkisi kapalı hesapta görünmez.');
}
console.log('Ana sayfa tahta düğmesi testi geçti.');
