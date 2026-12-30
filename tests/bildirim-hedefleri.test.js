// Her bildirim kendi sayfasını açar: görev ve hatırlatıcı Takvim, yazılı ve deneme kendi sayfaları; bildirim yalnız açılan sayfada görünen kayıtlar için çıkar.
const fs=require('fs'),assert=require('assert');
const ui=fs.readFileSync('js/core/shell-ui.js','utf8'),dash=fs.readFileSync('js/modules/dashboard.js','utf8'),com=fs.readFileSync('js/modules/communication.js','utf8'),aka=fs.readFileSync('js/modules/academic.js','utf8');
const a=ui.indexOf('function dateOf(x)'),b=ui.indexOf('function formatNoticeDate(');assert(a>0&&b>a);
const g=n=>{const d=new Date();d.setDate(d.getDate()+n);return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const veri={hatirlaticilar:[{id:'h1',baslik:'H',tarih:g(1),sahipUid:'u1'},{id:'h2',baslik:'Başkasının',tarih:g(1),sahipUid:'u9'}],sinavlar:[{id:'s1',ders:'Türkçe',tarih:g(2)}],denemeSinavlari:[{id:'d1',ad:'D',tarih:g(3)}],gorevler:[{id:'g1',baslik:'İYEP',sonTarih:g(4),sahipUid:'u1'},{id:'g2',baslik:'Bana verilen',sonTarih:g(5),sahipUid:'u9',sorumluOgretmenIdler:['t1']},{id:'g3',baslik:'Başkasının',sonTarih:g(5),sahipUid:'u9'}],konusmalar:[{id:'k1',okunmayanlar:{u1:2}}],duyurular:[{id:'y1',baslik:'Y',tarih:g(0)}]};
const satirlar=u=>new Function('arr','user','isTeacherUser','pageAllowed',ui.slice(a,b)+';return notificationRows()')(t=>veri[t]||[],()=>u,()=>!u.admin,()=>true);
const hedef=Object.fromEntries(satirlar({uid:'u1',admin:true}).map(r=>[r.id,`${r.module}:${r.page}`]));
assert.deepStrictEqual(hedef,{h1:'communication:calendar',h2:'communication:calendar',s1:'academic:written',d1:'academic:trial',g1:'communication:calendar',g2:'communication:calendar',g3:'communication:calendar',k1:'communication:messages',y1:'communication:announcements'});
assert.deepStrictEqual(satirlar({uid:'u1',ogretmenId:'t1'}).map(r=>r.id).sort(),['d1','g1','g2','h1','k1','s1','y1'],'Öğretmen yalnız kendi kayıtlarını ve kendisine verilen görevleri görmeli.');
assert(ui.includes('closeHeaderPopover();kayitAc(r)')&&/ShellUI=\{[^}]*kayitAc/.test(ui),'Tıklama kaydı açmalı.');
assert((aka.match(/data-kayit=/g)||[]).length===3&&com.includes('data-kayit="${esc(r.id)}"'),'Sayfalar kaydı işaretlemeli.');
assert(!/dayDiff\(x\.sonTarih\),'dashboard'\)/.test(dash)&&dash.includes("route:'tools',page:'form-belirli'"),'Ana sayfa satırları da ilgili sayfaya gitmeli.');
console.log('bildirim-hedefleri: OK');
