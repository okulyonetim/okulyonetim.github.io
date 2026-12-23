/* e-Okul yaş listesi → doğum tarihi: okuma ve eşleştirme (veriler kurgusaldır) */
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync('js/modules/people-import.js','utf8'),dir=fs.readFileSync('js/modules/people-directory.js','utf8'),brf=fs.readFileSync('js/modules/brifing.js','utf8');
const ctx={console,document:{getElementById:()=>({addEventListener(){}}),body:{}},MutationObserver:class{observe(){}},requestAnimationFrame(){},addEventListener(){}};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(src,ctx);
const P=ctx.PeopleImportUI,J=x=>JSON.parse(JSON.stringify(x));
const B=['S.No','Öğrenci No',null,'Adı',null,null,null,'Soyadı',null,null,null,'Cinsiyet','Doğum Tarihi',null,'Yaşı'],r=(s,no,ad,soyad,c,d)=>[s,no,null,ad,null,null,null,soyad,null,null,null,c,d,null,9];
const l=P.yasSatirlari([B,r(1,16,'ALİ CAN','ÖRNEK','Erkek',42602),r(2,8,'IŞIL','DENEME','Kız',43645),r(1,22,'IŞIL','DENEME','Kız',42929),r(2,5,'AYŞENUR','UYDURMA','Kız','01.02.2018'),r(3,9,'HAYALİ','YOKTUR','Erkek',43000),[...Array(11).fill(null),46379,.61,null,1]]);
assert.deepStrictEqual(J(l).map(x=>[x.no,x.dogum,x.cinsiyet]),[['16','2016-08-20','Erkek'],['8','2019-06-29','Kız'],['22','2017-07-13','Kız'],['5','2018-02-01','Kız'],['9','2017-09-22','Erkek']],'Gün kaymadan okunur; dip satırı atlanır.');
const o=[{id:'a',ogrenciAdi:'Ali Can Örnek',ogrenciNo:'99'},{id:'b',ogrenciAdi:'Işıl Deneme',ogrenciNo:'22'},{id:'c',ogrenciAdi:'IŞIL DENEME',ogrenciNo:'8'},{id:'d',ogrenciAdi:'Ayşe Nur Uydurma',ogrenciNo:'5'},{id:'e',ogrenciAdi:'Başka Biri',ogrenciNo:'9'}],{es,yok}=P.yasEslestir(l,o);
assert.deepStrictEqual(J(es.map(e=>[e.x.no,e.v.id])),[['16','a'],['8','c'],['22','b'],['5','d']],'Ad önce gelir; aynı adlılar numarayla ayrılır; bitişik/ayrı yazım fark etmez.');
assert.deepStrictEqual(J(yok.map(x=>x.no)),['9'],'Yalnız numarası tutan başka öğrenciye yazılmaz.');
assert.strictEqual(P.yasSatirlari([['S.No','Öğrenci No','Adı','Soyadı']]),null,'Sınıf listesi yaş listesi sayılmaz.');
assert(/some\(yasBasligi\)\)return importDogumTarihleri/.test(src),'Yaş listesi “e-Okul Aktar”a verilirse öğrenci silmez; doğum tarihi aktarımına gider.');
assert(dir.includes('data-kpd-act=\"pick-yas\"')&&dir.includes("case 'pick-yas'")&&brf.includes('data-brf-yas'),'Öğrenciler ve Brifing sayfasında düğme.');
console.log('yas-listesi: OK');
