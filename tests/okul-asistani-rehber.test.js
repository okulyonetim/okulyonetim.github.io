// Okul Asistanı sayfa rehberi: kataloğun her sayfası günlük dille bulunur; yeni sayfa rehbere yazılmadan yayımlanamaz.
const fs=require('fs'),assert=require('assert'),R=require('../js/modules/okul-asistani-rehber.js');
const nav=fs.readFileSync('js/core/app-nav.js','utf8'),adlar=Object.fromEntries([...nav.matchAll(/^  \[(['"])([a-z0-9-]+)\1,(['"])((?:(?!\3).)+)\3,'[a-z0-9-]+',/gm)].map(m=>[m[2],m[4]]));
assert(Object.keys(adlar).length>85,'Katalog okunamadı.');
for(const id in adlar)assert(R.SAYFALAR[id],`${id} (${adlar[id]}) rehberde yok; okul-asistani-rehber.js SAYFALAR'a ekleyin.`);
for(const id in R.SAYFALAR)assert(adlar[id],`${id} rehberde var, katalogda yok.`);
/* rehberdeki her sayfa, kendi ilk söz öbeğiyle ve menüdeki adıyla ilk sırada bulunur */
for(const id in R.SAYFALAR)for(const s of[R.SAYFALAR[id].split(';')[0],adlar[id]]){const e=R.esle(s,adlar);assert(e[0]?.id===id||e.some(x=>x.id===id&&x.puan>=e[0].puan-.02),`"${s}" → ${e[0]?.id} (beklenen ${id})`)}
for(const id in R.AYARLAR)assert.strictEqual(R.esle(R.AYARLAR[id][1].split(';')[0],adlar)[0]?.id,id);
/* öğretmenlerin ve idarenin kuracağı cümleler */
`sınıf listesi oluşturmam lazım=student-list
bana 6A nın listesi lazım=student-list
veli toplantısı için imza kağıdı=veli-toplantisi
öğrencileri sıralara oturtmak istiyorum=class-seats
bugün yoklama alacağım=student-attendance
yeni gelen öğrenciyi kaydetmem gerekiyor=students
öğrencinin fotoğrafını nasıl eklerim=students
okulun logosunu değiştireceğim=school-info
şifremi unuttum değiştirmek istiyorum=settings:account
temayı koyu yap=settings:appearance
deneme sonuçlarını gireceğim=results
yazılı kağıtlarını analiz etmem lazım=sinav-analizi
yazılı tarihlerini nereden giriyorum=written
karne notlarını gireceğim=grades
ödevini yapmayanları işaretleyeceğim=homework
ders içi performans notu vereceğim=rubric
proje ödevlerini puanlayacağım=project
kaynaştırma öğrencim için plan=bep-hazirla
yıllık planımı indirmek istiyorum=plans
zümre tutanağı hazırlayacağım=form-zumre
şök toplantısı yapacağız=form-sok
kulüp evraklarımı hazırlamam lazım=form-kulup
iki öğrenci kavga etti tutanak tutacağım=tutanak
dilekçe yazmam lazım=dilekce-olustur
rapor aldım izin girilecek=staff-leaves
öğretmene izin yazacağım=staff-leaves
izin dilekçesi hazırla=dilekce-izin
geziye gideceğiz ne yapmam lazım=gezi
23 nisan programı=form-belirli
servis listesi=transport
serviste kim nerede oturuyor=bus-seats
yemek listesini göster=food
veliye mesaj atmak istiyorum=messages
öğretmenlere duyuru yapacağım=announcements
anket yapmak istiyorum=polls
kağıdı kamerayla taratmak istiyorum=pdf-images
iki pdfi birleştir=pdf-merge
klasörün sırtına etiket=folder-spine
müfettiş gelecek hazırlık=teftis
yangın tatbikatı=acil-plan
kroki çizmem lazım=kat-plani
satın alma komisyonu üyeleri=committees
nöbet çizelgesini hazırlayacağım=duty
ders programını yazdır=schedule
ek ders ücretleri=ek-ders
hizmetlinin puantajı=puantaj
maaş değişikliği bildireceğim=payroll
öğretmenlerin imza listesi=teacher-list-builder
gelen evrakları kaydet=evrak
tebliğ imza sirküsü=teblig
zil saatlerini değiştir=settings:lesson-hours
yarın kar tatili oldu girmem lazım=holiday
yedek almak istiyorum=settings:storage
öğretmene kullanıcı hesabı aç=settings:users
öğretmenlerin yetkilerini değiştir=settings:roles
bildirim gelmiyor=settings:permissions
ana sayfadaki kartların yerini değiştir=settings:app
risk haritası=sinif-rehberlik
gözlem formu dolduracağım=tymm-olcek
atasözü çalışması=dilimiz
teneffüste oynayacak oyun=oyun-aylik
kapak ve ayraç yazdıracağım=ogretmen-dosyasi
öğretmenlerin aylık devam çizelgesi=attendance
diplomasını kaybetmiş mezun geldi=diploma-request
çocuğun okula başlama yaşı tutuyor mu=school-age-calculator
yemekhane denetim formu=food-audit
veliyle görüştüm kaydedeceğim=parentmeeting
kendime not alacağım=notes
ara tatil ne zaman=acad-calendar
uygulamayı nasıl kullanacağım=guide
iş kazası oldu=isg
hatırlatmaları kapat=settings:reminders
sınav kağıtlarını teslim tutanağı=yazili-teslim
ders kesim raporu=ders-kesim
okul brifingi=brifing
hangi öğretmenler planını vermedi=form-bep
öğretmenden evrak isteyeceğim=evrak-teslim
öğretmenin telefon numarası=teachers
temizlik personeli ekle=staff
bu ay idare olarak ne yapmam gerekiyor=monthflow`.split('\n').forEach(x=>{const[s,b]=x.split('=');assert.strictEqual(R.esle(s,adlar)[0]?.id,b,s)});
for(const s of['kuantum fiziği nedir','merhaba','teşekkür ederim'])assert.strictEqual(R.esle(s,adlar).length,0,s);
console.log('okul-asistani-rehber: OK');
