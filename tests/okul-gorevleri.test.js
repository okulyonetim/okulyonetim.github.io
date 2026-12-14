/* Okul görevleri: kimin hangi işi yapacağı okul verisinden canlı çözülür (Kontrol Listeleri, pano hatırlatmaları, Evrak Teslim). */
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const data={
 ogretmenler:[
  {id:'t1',ad:'Ayşe',soyad:'Kaya',brans:'Sınıf Öğretmenliği',ilkokul:true},
  {id:'t2',ad:'Mehmet',soyad:'Demir',brans:'Matematik',ortaokul:true},
  {id:'t3',ad:'Zeynep',soyad:'Ak',brans:'Türkçe',ortaokul:true},
  {id:'t4',ad:'Ali',soyad:'Can',brans:'Matematik',ortaokul:true,unvan:'Müdür Yardımcısı'},
  {id:'t5',ad:'Bilal',soyad:'Baykar',brans:'Sınıf Öğretmenliği',unvan:'Müdür'},
  {id:'t6',ad:'Elif',soyad:'Er',brans:'Sınıf Öğretmenliği'},
  {id:'t7',ad:'Pasif',soyad:'Kişi',brans:'Fen Bilimleri',ortaokul:true,aktif:false}
 ],
 siniflar:[{id:'c1',ad:'3/A',sinifOgretmeniId:'t1'},{id:'c2',ad:'6/B',sinifOgretmeniId:'t3'},{id:'c3',ad:'2/A',sinifOgretmeniId:'t6'},{id:'c4',ad:'7/A',sinifOgretmeniId:'t7'}],
 kurulKomisyonlar:[{id:'k1',ad:'Zümre Başkanları Kurulu',baskanId:'t5',asilUyeler:[{tur:'ogretmen',id:'t2'},{tur:'ogretmen',id:'t1'}]},{id:'k2',ad:'Okul Afet ve Acil Durum Ekibi',baskanId:'t4',asilUyeler:[{tur:'ogretmen',id:'t3'},{tur:'ogrenci',id:'s1'}]}],
 sosyalKulupler:[{id:'s1',ad:'Kütüphanecilik Kulübü',ogretmenIdler:['t2','t3']}],
 belirliGunler:[{id:'b1',ad:'Cumhuriyet Bayramı',ogretmenIdler:['t3']}],
 okulBilgileri:[{id:'ayarlar',mudurId:'t5',kademeler:['ilkokul','ortaokul']}]
};
const ctx={console,AppStore:{data:t=>data[t]}};ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(fs.readFileSync('js/modules/okul-gorevleri.js','utf8'),ctx);
const G=ctx.OkulGorevleri,ids=h=>G.cozumle(h).map(x=>x.id).sort().join(',');

/* gruplar okul verisinden */
assert.strictEqual(ids({gruplar:['herkes']}),'t1,t2,t3,t4,t5,t6','Tüm öğretmenler: pasif öğretmen hariç herkes.');
assert.strictEqual(ids({gruplar:['rehber']}),'t1,t3,t6','Sınıf rehber öğretmenleri Sınıflar kaydından; pasif öğretmen düşer.');
assert.strictEqual(ids({gruplar:['rehber-ilkokul']}),'t1,t6','1–4. sınıf öğretmenleri.');
assert.strictEqual(ids({gruplar:['rehber-ortaokul']}),'t3','5–8. sınıf rehber öğretmenleri.');
assert.strictEqual(ids({gruplar:['zumre']}),'t1,t2','Zümre başkanları kurulun asıl üyeleri; kurulu yöneten müdür sayılmaz.');
assert.strictEqual(ids({gruplar:['kulup']}),'t2,t3','Kulüp danışmanları Sosyal Kulüpler kaydından.');
assert.strictEqual(ids({gruplar:['belirli']}),'t3','Belirli gün görevlileri.');
assert.strictEqual(ids({gruplar:['idareci']}),'t4,t5','Müdür (Okul Bilgileri) ve müdür yardımcısı (unvan).');
assert.strictEqual(ids({gruplar:['ilkokul']}),'t1,t5,t6','İlkokul: kart işareti, yoksa sınıfı, yoksa branşı.');
assert.strictEqual(ids({gruplar:['ortaokul']}),'t2,t3,t4','Ortaokul öğretmenleri öğretmen kartından.');
assert.strictEqual(ids({gruplar:['brans:Matematik']}),'t2,t4','Branşa göre.');
assert.strictEqual(ids({gruplar:['kurul:k2']}),'t3,t4','Kurul üyeleri: başkan + öğretmen üyeler, öğrenci üye hariç.');

/* birleşim, ek kişi, hariç */
assert.strictEqual(ids({gruplar:['rehber','zumre'],ekle:['t5'],haric:['t1']}),'t2,t3,t5,t6','Gruplar birleşir, ek kişi eklenir, hariç tutulan çıkar.');
assert.strictEqual(G.kapsar({gruplar:['rehber']},'t6'),true);
assert.strictEqual(G.kapsar({gruplar:['rehber']},'t2'),false);
assert.strictEqual(G.kapsar({gruplar:['rehber'],haric:['t6']},'t6'),false,'Hariç tutulan kapsanmaz.');
const ayse=G.cozumle({gruplar:['rehber','zumre']}).find(x=>x.id==='t1');
assert.deepStrictEqual([...ayse.nedenler],['Sınıf rehber öğretmeni · 3/A','Zümre başkanı · Sınıf Öğretmenliği'],'Görev nedeni sınıf ve branşla gösterilir.');

/* sınıf öğretmeni değişince görev kendiliğinden yeni kişiye geçer */
data.siniflar=data.siniflar.map(c=>c.id==='c1'?{...c,sinifOgretmeniId:'t2'}:c);
assert.strictEqual(ids({gruplar:['rehber-ilkokul']}),'t2,t6','Sınıf öğretmeni değişince liste güncellenir.');

/* eski maddeler */
assert.deepStrictEqual(JSON.parse(JSON.stringify(G.normalize({hedefTip:'ozel',hedefOgretmenIdler:['t2'],hedefOgretmenAdlari:{t2:'Mehmet Demir'}}))),{gruplar:[],ekle:['t2'],haric:[],adlar:{t2:'Mehmet Demir'}});
assert.deepStrictEqual(JSON.parse(JSON.stringify(G.normalize({hedefTip:'ilkokul'}))).gruplar,['ilkokul']);
assert.deepStrictEqual(JSON.parse(JSON.stringify(G.normalize({}))).gruplar,['herkes'],'Hedefsiz eski madde herkese.');
assert.strictEqual(G.uyumlu({gruplar:['herkes']}).hedefTip,'herkes');
const u=G.uyumlu({gruplar:['rehber']});assert.strictEqual(u.hedefTip,'ozel');assert.deepStrictEqual([...u.hedefOgretmenIdler].sort(),['t2','t3','t6'],'Eski sürüm için o anki kişiler yazılır.');

/* boş grup uyarısı, etiket, öneri */
data.belirliGunler=[];
assert.deepStrictEqual([...G.bosGruplar({gruplar:['belirli','rehber']}).map(x=>x.key)],['belirli'],'Boş grup uyarısı.');
assert.strictEqual(G.etiket({gruplar:['rehber','zumre'],ekle:['t5'],haric:['t1']}),'Sınıf rehber öğretmenleri + Zümre başkanları + 1 kişi · 1 kişi hariç');
assert.strictEqual(G.oner('Zümre öğretmenler kurulu toplantı tutanakları'),'zumre');
assert.strictEqual(G.oner('Şube Öğretmenler Kurulu (ŞÖK) toplantısı'),'rehber');
assert.strictEqual(G.oner('Sınıf rehberlik yıllık çalışma planı'),'rehber');
assert.strictEqual(G.oner('Sosyal kulüp yıllık planları'),'kulup');
assert.strictEqual(G.oner('Matematik dersi yıllık planı'),'brans:Matematik');
assert.strictEqual(G.oner('Ünitelendirilmiş yıllık plan'),'','Genel iş için öneri yok.');
const g=G.gruplar();assert(g.some(x=>x.key==='brans:Türkçe'&&x.sayi===1)&&g.some(x=>x.key==='kurul:k2'),'Branş ve kurul grupları listelenir.');
data.okulBilgileri=[{id:'ayarlar',mudurId:'t5',kademeler:['ortaokul']}];
assert(!G.gruplar().some(x=>x.key==='ilkokul'),'Tek kademeli okulda kademe grupları gizlenir.');
console.log('okul-gorevleri: OK');
