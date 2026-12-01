/* design-system.css yalnız giriş noktasıdır (@import ile design-system-base.css). Testler "merkezi CSS" içeriğini aradığından ikisini birleştirir. */
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..','..');
module.exports=function designSystemCss(){
 const entry=fs.readFileSync(path.join(root,'css/design-system.css'),'utf8');
 const imp=[...entry.matchAll(/@import\s+url\(["']?\.\/([^"')?]+)/g)].map(m=>fs.readFileSync(path.join(root,'css',m[1]),'utf8'));
 return imp.join('\n')+'\n'+entry;
};
