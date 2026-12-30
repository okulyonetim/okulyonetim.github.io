// İzinler tek pencereden eklenir, düzenlenir ve silinir; öğretmen detayı dilekçe sayfasına göndermez.
const fs=require('fs'),assert=require('assert'),oku=f=>fs.readFileSync(f,'utf8');
const m=oku('js/modules/management.js'),d=oku('js/modules/people-directory.js'),t=oku('js/modules/tools.js'),css=oku('css/gorunum-ortak.css');
const al=(s,ad)=>{const i=s.indexOf(ad);assert(i>=0,ad);return s.slice(i,s.indexOf('\n',i))};
const norm=new Function(al(m,'const norm=')+';return norm')(),grup=new Function('norm',al(m,'function izinGrubu(')+';return izinGrubu')(norm);
assert.deepStrictEqual(['Tek Hekim','RAPORLU','Refakat İzni','YILLIK İZİNLİ','Mazeret İzni','Görevlendirme'].map(grup),['saglik','saglik','saglik','yillik','mazeret','diger']);
const govde=al(t,'  izinTurundenKodUret(tur){').trim().replace(/,$/,''),kod=new Function(`return ({${govde}})`)();
assert.deepStrictEqual(['Sağlık Raporu','Tek Hekim','Sağlık Kurulu Raporu','RAPORLU','Sağlık Kurulu Raporu(Refakat)','Görevlendirme','Yıllık İzin'].map(x=>kod.izinTurundenKodUret(x)),['R','R','R','R','İ','+','İ']);
const ekle=new Function('OgretmenIzinService',al(m,'function izinGunEkle(')+';return izinGunEkle')({_isoTarihYaz:x=>`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`});
assert.strictEqual(ekle('2026-12-30',4),'2027-01-03');
const ac=d.slice(d.indexOf('function izinAc('),d.indexOf('\n}\n',d.indexOf('function izinAc(')));
assert(ac.includes('izinPenceresi({tur,kayitId,kisiId:id})')&&!ac.includes('openPage')&&!ac.includes('setActiveModule'),'Öğretmenin izni sayfa değişmeden açılmalı.');
assert(d.includes("case 't-leave-edit'")&&m.includes('data-izin-sil')&&m.includes('data-izin-duzenle'),'İzin kaydı düzenlenip silinebilmeli.');
assert(m.includes('Yine de nöbet yazılsın mı?'),'İzinli öğretmene nöbet yazılırken sorulmalı.');
assert(css.includes(':is([data-alan],[data-alan-kap])[hidden]{display:none!important}'),'Gizlenen form bölümleri yeni görünümlerde de gizli kalmalı.');
console.log('izin-penceresi: OK');
