// Maaş Değişikliği: sayılar kayıtlardan gelir, ay ay saklanır, başlıklar değişir. İzin Dilekçeleri: öğretmen de seçilir, izne işlenir.
const fs=require('fs'),assert=require('assert'),vm=require('vm');
const src=fs.readFileSync('js/modules/payroll-change.js','utf8'),mg=fs.readFileSync('js/modules/management.js','utf8');
const depo={},uzak={};
function yukle(veri){
  const win={AKTIF_KULLANICI:{uid:'u1',admin:true},AppStore:{data:t=>veri[t]||[]},toast(){},confirm:()=>true,addEventListener(){},KaPrefs:{get:(k,d)=>depo[k]??d,set:(k,v)=>{depo[k]=v},remoteSet:o=>Object.assign(uzak,o)}};win.window=win;
  const D=class extends Date{constructor(...a){a.length?super(...a):super('2026-10-14T10:00')}};
  vm.runInContext(fs.readFileSync('js/modules/terfi-core.js','utf8')+'\n'+src,vm.createContext({window:win,console,Date:D,String,Array,Number,Math,JSON,Object,RegExp,Set,Map,setTimeout:f=>f(),clearTimeout(){},requestAnimationFrame:()=>{},document:{getElementById:()=>win.kok,querySelector:()=>null}}));
  win.kok={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[]};return win;
}
const veri={ogretmenler:[{id:'t1',ad:'Ayşe',soyad:'Demir',derece:'5',kademeNo:'3',sonTerfiTarihi:'2025-10-20',tcKimlikNo:'10000000146'},{id:'t2',ad:'Can',soyad:'Ak'},{id:'t4',ad:'Müge',soyad:'Er',unvan:'Müdür Yardımcısı'},{id:'t3',ad:'Pasif',soyad:'Kişi',aktif:false}],personel:[{id:'p1',adSoyad:'Veli Yıldız',gorev:'Hizmetli'}],
  ogretmenIzinleri:[{id:'i1',ogretmenId:'t2',tur:'Ücretsiz İzin',baslangic:'2026-09-20',bitis:'2026-12-20'},{id:'i2',ogretmenId:'t1',tur:'Ücretsiz İzin',baslangic:'2026-01-01',bitis:'2026-01-20'}],personelIzinler:[{id:'i3',personelId:'p1',tur:'Raporlu',baslangic:'2026-10-05',bitis:'2026-10-14'}]};
let w=yukle(veri),M=w.PayrollChangeModule;assert(M.open());
let n=M.sayilar();assert.deepStrictEqual([n.gecenAyPersonelSayisi,n.buAyGiren,n.buAyCikan,n.aylikSizIzinde,n.odeme],[3,0,0,1,2],'öğretmen ve idareciler sayılır, hizmetli sayılmaz');
assert(w.kok.innerHTML.includes('Kayıtlardan: 2 öğretmen, 1 idareci')&&w.kok.innerHTML.includes('Can Ak'));
assert(w.kok.innerHTML.includes('Ayşe Demir eklenebilir'),'terfi zamanı gelen önerilir');assert(w.kok.innerHTML.includes('Veli Yıldız eklenebilir'),'raporlu önerilir');
/* saklanan ay: elle yazılan sayı ve kişiler geri gelir, TC saklanmaz ama belgeye yazılır */
depo['maas_2026_10:u1']=JSON.stringify({t:1,elle:{gecenAyPersonelSayisi:9},C:[{kaynakId:'o_t1',kaynakTuru:'ogretmen',ad:'Ayşe Demir',gorev:'Öğretmen',tarih:'2026-10-05',neden:'Atama'}],B:[]});depo['maasMetin:u1']=JSON.stringify({baslik:'AYLIK BİLDİRİM',C_ad:'GELENLER'});
w=yukle(veri);M=w.PayrollChangeModule;M.open();n=M.sayilar();
assert.deepStrictEqual([n.gecenAyPersonelSayisi,n.buAyGiren,n.odeme,n.hesap.gecenAyPersonelSayisi],[9,1,9,2]);
let r=M.reportBody();for(const x of['AYLIK BİLDİRİM','C) GELENLER','10000000146','05.10.2026'])assert(r.includes(x),x);
assert(/map\(\(\{tc,\.\.\.k\}\)=>k\)/.test(src),'TC tercih belgesine yazılmamalı');
assert(src.includes("duzenle:true,sablon:{belge:'maas-degisikligi'"),'çıktı düzenlenebilir açılmalı');
/* dilekçe */
const al=(a,b)=>mg.slice(mg.indexOf(a),mg.indexOf(b));
const kod=al('function dilekceKisi(','async function dilekceYazdir(')+al('function dilekceIzni(','function dilekceListesi(');
const dene=(yetki)=>new Function('arr','teacherName','personelName','canEditStaff','aktifKullanici','global','izinBas','izinBit',`const benimOgretmenId=()=>'t2';${kod};return{dilekceKisi,dilekceKisileri,dilekceBelgeVerisi,dilekceIzni}`)(t=>veri[t]||[],o=>`${o.ad} ${o.soyad}`,p=>p.adSoyad,()=>yetki,()=>({}),{},x=>x.baslangic,x=>x.bitis);
let F=dene(true);assert.strictEqual(F.dilekceKisileri().teacher.length,3);assert.strictEqual(F.dilekceKisileri().staff.length,1);
F=dene(false);assert.deepStrictEqual(F.dilekceKisileri().teacher.map(x=>x.id),['t2'],'yetkisiz öğretmen yalnız kendini görür');assert.strictEqual(F.dilekceKisileri().staff.length,0);
const b=F.dilekceBelgeVerisi({ogretmenId:'t1',izinTuru:'Yıllık İzin',baslangicTarihi:'2026-10-19',bitisTarihi:'2026-10-23',sure:5});assert.strictEqual(b.ad,'Ayşe Demir');assert.strictEqual(b.tc,'10000000146');assert.strictEqual(b.unvan,'Öğretmen');
assert.strictEqual(F.dilekceBelgeVerisi({personelId:'p1',izinTuru:'Mazeret İzni',sure:1}).unvan,'Hizmetli','eski personel dilekçeleri de açılır');
assert.strictEqual(F.dilekceIzni({ogretmenId:'t2',baslangicTarihi:'2026-10-01'}).id,'i1');assert.strictEqual(F.dilekceIzni({ogretmenId:'t1',baslangicTarihi:'2026-10-01'}),null);
console.log('izin-dilekcesi-maas: OK');
