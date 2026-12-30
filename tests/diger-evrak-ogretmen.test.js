// Diğer Evraklar: öğretmen seçilir, tür elle yazılabilir; evrak öğretmen detayında ve raporunda görünür.
const fs=require('fs'),assert=require('assert');
const form=fs.readFileSync('js/modules/rubric-settings-core.js','utf8'),ui=fs.readFileSync('js/modules/people-classic-ui.js','utf8'),dir=fs.readFileSync('js/modules/people-directory.js','utf8'),rap=fs.readFileSync('js/modules/people-reports.js','utf8');
const a=ui.indexOf('function teacherDocs(o){'),b=ui.indexOf('\nconst helpers=',a);assert(a>0&&b>a);
const veri=[{id:'1',evrakAdi:'6-A Veli Toplantısı',tur:'Veli Toplantı Tutanağı',ogretmenId:'t1',tarih:'2026-12-30',teslimEdildi:true},{id:'2',evrakAdi:'Eski',aciklama:'ÜNAL BALIK',tarih:'2026-10-13'},{id:'3',evrakAdi:'Başkasının',ogretmenId:'t2',aciklama:'Ünal Balık getirdi'},{id:'4',evrakAdi:'Ad',aciklama:'Ünal Balıkçı'}];
const f=new Function('arr','fullName',ui.slice(a,b)+';return teacherDocs')(()=>veri,o=>`${o.ad} ${o.soyad}`);
assert.deepStrictEqual(f({id:'t1',ad:'Ünal',soyad:'Balık'}).map(x=>[x.id,x.ad,x.durum]),[['1','6-A Veli Toplantısı','Teslim alındı'],['2','Eski','Bekliyor']]);
for(const t of ['Elle yaz…','name="turElle"',"ogretmenId:String(fd.get('ogretmenId')||'')",'bindEvrakForm(modal)'])assert(form.includes(t),t);
assert(dir.includes('docs=H.teacherDocs(o)')&&rap.includes('docs=h.teacherDocs(o)')&&rap.includes("['Evrak','Tür','Sınıf','Tarih','Durum']"));
console.log('diger-evrak-ogretmen: OK');
