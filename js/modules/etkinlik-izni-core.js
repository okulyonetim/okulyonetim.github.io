/* Koruk Asistan — Etkinlik dilekçesi ve oluru çekirdeği (DOM kullanmaz): tema ve alt hedefler, Türkçe ekler, belge metinleri.
 * Belgeler WordOnizleme'nin okuduğu satır içi biçimle yazılır; aynı kâğıt hem yazdırılır hem Word olur. */
(function(global){
'use strict';
/* Tema, alt hedef ve kategoriler e-Okul Sosyal Etkinlik ekranındaki sıra ve yazımla. */
const TEMALAR=[
 {kod:'B',ad:'Bilim',alt:['Öğrencilerin bilim etiği ve araştırma sorumluluğu bilincini artırmaya yönelik etkinlikler düzenlenecektir.','Öğrencilerin bilimsel araştırma, yöntem, teknik ve becerilerinin artırılmasına yönelik etkinlikler gerçekleştirilecektir.','Harezmi Eğitim Modeli ile çok boyutlu düşünme becerileri desteklenecektir.','Öğrencilerin analitik ve eleştirel düşünme becerilerini geliştirmelerine yönelik etkinlikler düzenlenecektir.','Öğrencilerin dijital okuryazarlık becerilerinin gelişmesine katkı sağlanarak yenilikçi projeler hazırlamaları teşvik edilecektir.'],
  kategori:'Bilim Fuarı|Bilim Gezisi|Bilim İnsanı Buluşması|Bilim Olimpiyatı|Bilim Şenliği|Bilimsel Analiz|Bilimsel Araştırma|Bilimsel Gözlem|Bilimsel Söyleşi|Deney|Elektronik Uygulamaları|Enerji Uygulamaları|Faydalı Model|Harezmî Eğitim Modeli|Havacılık Uygulamaları|Kodlama|Matematik Uygulamaları|Mühendislik Tasarımı|Patent|Problem Çözme|Proje Geliştirme|Robotik|Siber Güvenlik|Sosyal Sorumluluk|Tarım Teknolojileri|Yapay Zekâ Uygulamaları|Zekâ Oyunları'.split('|')},
 {kod:'DÇT',ad:'Doğa - Çevre - Toplum',alt:['Öğrencilere doğanın bir emanet olduğu anlayışının kazandırılması, muhtemel sorunlara karşı önleyici bir tutum benimsetilmesi ve sosyal sorumluluk bilincinin geliştirilmesi amacıyla etkinlikler düzenlenecektir.','Öğrencilerin çevre sorunlarına duyarlılıklarının artırılması ve sürdürülebilir yaşam konusunda sorumluluk bilinçlerinin geliştirilmesi amacıyla etkinlikler düzenlenecektir.','Öğrencilerin geri dönüşüm, atık yönetimi, enerji tasarrufu ve doğa dostu yaşam alışkanlıklarında sorumluluk üstlenmelerini sağlayacak etkinlikler düzenlenecektir.','Öğrencilerin ilk yardım ve güvenli davranışlar konusunda bilgi, beceri ve farkındalık kazanmalarına yönelik etkinlikler düzenlenecektir.','Öğrencilerde afet bilinci oluşturulması amacıyla etkinlikler düzenlenecektir.','Disiplinler arası çevre ve toplum bilinci projeleri geliştirilecektir.'],
  kategori:'Afet Bilinci|Afet Hazırlığı|Ağaç Dikimi|Bilinçli Tüketim|Bitki Yetiştirme|Çevre Farkındalığı|Çevre Temizliği|Doğa Gözlemi|Doğa Koruma|Enerji Tasarrufu|Geri Dönüşüm|Güvenli Yaşam|Hayvanları Koruma|İklim Değişikliği|İleri Dönüşüm|İlk Yardım|Kompost|Sıfır Atık|Sosyal Sorumluluk|Su Tasarrufu|Sürdürülebilir Yaşam|Trafik Güvenliği'.split('|')},
 {kod:'KD',ad:'Kültür Dünyamız',alt:['Kültürel değerlere yönelik farkındalık oluşturma çalışmaları yapılacaktır.','Somut kültürel mirasın öğrenilmesine yönelik etkinlikler düzenlenecektir.','Somut olmayan kültürel mirasın aktarımına yönelik etkinlikler yürütülecektir.','Öğrencilerin tarihî mirası tanıyarak geçmişle bağ kurmalarını ve sosyal hayata uyum becerilerini geliştirmelerini amaçlayan etkinlikler düzenlenecektir.','Öğrencilerin millî ve evrensel kültür değerlerinden ilham alarak özgün eserler üretmeleri teşvik edilecek, bu eserlerin sergilenmesi sağlanacaktır.'],
  kategori:'Açık Oturumlar|Afiş Hazırlama Çalışmaları|Anma Programları|Arşiv Oluşturma Çalışmaları|Belgesel Hazırlama Çalışmaları|Bilgi Yarışmaları|Bülten Hazırlama Çalışmaları|Çalıştaylar|Çevrim İçi Dergi Hazırlama Çalışmaları|Dergi Hazırlama Çalışmaları|Destan Anlatımları|Drama Etkinlikleri|Efsane Anlatımları|El Sanatları Uygulamaları|Envanter Hazırlama Çalışmaları|Fotoğraf Çekim Çalışmaları|Fotoğraf Sergileri|Fotoğraf Yarışmaları|Fuarlar|Gazete Hazırlama Çalışmaları|Geleneksel Çocuk Oyunları|Geleneksel Kıyafet Tanıtımları|Geleneksel Tören Uygulamaları|Gölge Oyunu Gösterileri|Halk Hikâyesi Anlatımları|Halk Oyunu Gösterileri|Haritalandırma Çalışmaları|Hitabet Yarışmaları|İmza Günleri|Kermesler|Kısa Film Hazırlama Çalışmaları|Kısa Görüntü Hazırlama Çalışmaları|Kısa Görüntü Yarışmaları|Konferanslar|Kukla Gösterileri|Kutlama Programları|Kültür Radyosu Çalışmaları|Kültürel Araştırma Çalışmaları|Kültürel Derleme Çalışmaları|Kültürel Mirası Koruma Uygulamaları|Kültürel Rota Gezileri|Kültürel Şenlikler|Kültürel Ürün Tasarlama Çalışmaları|Kültürel Ürün Yarışmaları|Masal Anlatımları|Meddah Gösterileri|Model Yapımı Çalışmaları|Mutfak Uygulamaları|Mülakat Çalışmaları|Münazaralar|Müze Gezileri|Okuma Çemberleri|Okuma Programları|Ören Yeri Gezileri|Panel Etkinlikleri|Pano Hazırlama Çalışmaları|Röportaj Çalışmaları|Seminerler|Sempozyumlar|Sergiler|Sesli Program Hazırlama Çalışmaları|Sosyal Sorumluluk|Söyleşiler|Sözlü Tarih Çalışmaları|Sunum Yarışmaları|Şehir Tanıma Gezileri|Şiir Dinletileri|Şiir Okuma Yarışmaları|Şiir Yazma Yarışmaları|Tanıtım Günleri|Tarihî Mekân Gezileri|Tiyatro Gösterileri|Yazı Yarışmaları|Zanaatkâr Buluşmaları|Ziyaret Etkinlikleri'.split('|')},
 {kod:'S',ad:'Sanat',alt:['Öğrencilerin geleneksel sanatları tanımaları, tanıtmaları ve bu sanatlarla ilgili etkinlikler yapmaları sağlanacaktır.','Öğrencilerin sanatçılar ve zanaatkârlarla etkileşimlerini artırmaya yönelik etkinlikler düzenlenecektir.','Öğrencilerin sahne sanatlarına katılımı artırılacaktır.','Öğrencilerin sosyal etkinlikler aracılığıyla sanatı bir araç olarak kullanabilecekleri sosyal sorumluluk projeleri ve etkinlikler düzenlenecektir.','Öğrencilerin sanatın farklı alanları aracılığıyla kendilerini ifade etme becerilerini geliştirecek etkinlikler düzenlenecektir.'],
  kategori:'Ahşap Boyama|Anı Yazma|Animasyon|Beste|Biyografi Yazma|Cam Boyama|Çini|Deneme Yazma|Dijital Çizim|Dokuma|Drama|Ebru|Film|Fotoğraf|Gölge Oyunu|Grafik Sanatlar|Günlük Yazma|Hat|Hikâye Yazma|Keçe|Koro|Kukla|Makale Yazma|Maket|Masal Yazma|Mask|Mektup Yazma|Minyatür|Mozaik|Müzik Dinletisi|Opera|Origami|Orkestra|Otobiyografi Yazma|Özgün Baskı Resmi|Pandomim|Resim|Ritim|Rölyef|Sanat Sergisi|Sanat Yarışması|Sanatçı Buluşması|Seramik|Sosyal Sorumluluk|Şan|Şiir Dinletisi|Şiir Yazma|Takı Tasarımı|Tekstil Tasarımı|Tezeneli Çalgılar|Tezhip|Tiyatro|Tiyatro Metni Yazma|Tuşlu Çalgılar|Üflemeli Çalgılar|Vurmalı Çalgılar|Yaylı Çalgılar|Yazar Buluşması|Zanaatkâr Buluşması'.split('|')},
 {kod:'SP',ad:'Spor',alt:['Öğrencilerin düzenli fiziksel aktivite ve sağlıklı yaşam alışkanlıkları kazanmaları amacıyla etkinlikler düzenlenecektir.','Öğrencilerin sosyal ve duygusal becerilerinin geliştirilmesine katkı sağlayacak spor etkinlikleri gerçekleştirilecektir.','Kapsayıcı spor ortamlarının yaygınlaştırılması sağlanacaktır.','Geleneksel sporların tanıtımı yapılacak ve bu sporlara katılımın artırılması sağlanacaktır.','Öğrencilerin çeşitli spor aktiviteleri aracılığıyla adil oyun anlayışı ile etik değerler kazanmaları ve bu değerleri günlük yaşamlarına aktarmalarına yönelik çalışmalar yapılacaktır.'],
  kategori:'Aba Güreşi|Atıcılık|Atletizm|Atlı Cirit|Atlı Kızak|Atlı Okçuluk|Badminton|Basketbol|Beyzbol|Bilardo|Binicilik|Bisiklet|Bocce|Boks|Bowling|Briç|Buz Hokeyi|Buz Pateni|Cimnastik|Curling|Dağcılık|Dans Sporları|Dart|Eğir Oyunu|Eskrim|E-Spor|Fitness|Florbal|Futbol|Futsal|Geleneksel Kızak|Geleneksel Türk Okçuluğu|Goalball|Golf|Güreş|Halat Çekme|Halk Oyunları|Halter|Hava Sporları|Hentbol|Hokey|İzcilik|Judo|Kampçılık|Kano|Karakucak Güreşi|Karate|Kayak|Kızak|Kick Boks|Korumalı Futbol|Kökbörü|Kuşak Güreşi|Kürek|Mangala Oyunu|Mas Güreşi|Masa Tenisi|Matrak|Modern Pentatlon|Motosiklet|Muay Thai|Okçuluk|Onikitaş Oyunu|Oryantiring|Otomobil Sporları|Rafting|Ragbi|Rahvan Binicilik|Satranç|Sosyal Sorumluluk|Sualtı Sporları|Sutopu|Şalvar Güreşi|Taekwondo|Tekerlekli Sandalye Basketbol|Tenis|Tepük|Triatlon|Voleybol|Vücut Geliştirme|Wushu|Yağlı Güreş|Yelken|Yüzme'.split('|')}
];
/* e-Okul “Sosyal Etkinlik Tanımlama” ekranındaki etkinlik türleri ve okul dışı etkinliği düzenleyen kurumlar */
const TURLER=[['okul','Okul Etkinliği'],['dis','Okul Dışı Bireysel Etkinlik']];
const KURUMLAR=['Millî Eğitim Bakanlığına Bağlı Kurumlar','Gençlik ve Spor Bakanlığına Bağlı Kurumlar','Belediyeler','Üniversiteler','Aile, Çalışma ve Sosyal Hizmetler Bakanlığına Bağlı Kurumlar','Sanayi ve Teknoloji Bakanlığına Bağlı Kurumlar','Kültür ve Turizm Bakanlığına Bağlı Kurumlar','Sivil Toplum Kuruluşları','Diğer Resmî Kurumlar'];
const YERLER=['Çok amaçlı salon','Kütüphane','Okul bahçesi','Spor salonu','Konferans salonu','Fen laboratuvarı','Bilişim sınıfı','Görsel sanatlar atölyesi'];
const NOKTA='…………………………';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const buyuk=v=>String(v||'').trim().toLocaleUpperCase('tr');

/* ── Türkçe ekler ── */
const sonUnlu=s=>(String(s||'').toLocaleLowerCase('tr').match(/[aeıioöuüâîû](?=[^aeıioöuüâîû]*$)/)||['a'])[0];
const dar=s=>({a:'ı','ı':'ı','â':'ı',e:'i',i:'i','î':'i',o:'u',u:'u','û':'ü','ö':'ü','ü':'ü'}[sonUnlu(s)]);
const genis=s=>/[aıouâ]/.test(sonUnlu(s))?'a':'e';
const unluBiter=s=>/[aeıioöuüâîû]$/.test(String(s||'').toLocaleLowerCase('tr'));
/* Ayşe YILMAZ → ’ın, Mehmet KAYA → ’nın */
const tamlayan=ad=>`’${unluBiter(ad)?'n':''}${dar(ad)}n`;
/* “… Turnuvası” → nı; iyelik eki taşımayan ad “…” etkinliğini olur. */
const belirtme=ad=>/[ıiuü]$/.test(String(ad||'').trim().toLocaleLowerCase('tr'))?`n${dar(ad)}`:' etkinliğini';
/* Okul içindeki yer: Çok amaçlı salon → çok amaçlı salonunda, Kütüphane → kütüphanesinde, Okul bahçesi → bahçesinde */
function yerde(yer){
 let y=String(yer||'').trim();if(!y)return`${NOKTA}`;
 y=y.replace(/^okul(un)?\s+/i,'');if(!/^[A-ZÇĞİÖŞÜ]{2}/.test(y))y=y.charAt(0).toLocaleLowerCase('tr')+y.slice(1);
 if(/[ıiuü]$/.test(y))return`${y}nd${genis(y)}`;
 if(unluBiter(y)){const u=dar(y);return`${y}s${u}nd${genis(y)}`}
 if(/[aeıioöuü][^\s]*[aeıioöuü]k$/i.test(y.split(' ').pop()))y=y.slice(0,-1)+'ğ';
 return`${y}${dar(y)}nd${genis(y)}`;
}
/* ── tarih ve saat ── */
const GUNLER=['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
const tarih=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v||''));return m?`${m[3]}.${m[2]}.${m[1]}`:'…/…/20…'};
const gun=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))?GUNLER[new Date(`${v}T12:00:00`).getDay()]:'……………';
const saat=e=>e.bas?`${e.bas.replace(':','.')}${e.bit?`-${e.bit.replace(':','.')}`:''}`:'….…-….…';
/* Birden çok gün süren etkinlik: 18.02.2027-20.02.2027 */
const cokGun=e=>!!e.sonTarih&&e.sonTarih!==e.tarih;
const neZaman=e=>cokGun(e)?`${tarih(e.tarih)}-${tarih(e.sonTarih)} tarihlerinde`:`${tarih(e.tarih)} ${gun(e.tarih)} günü`;
const temaBul=kod=>TEMALAR.find(t=>t.kod===String(kod||'').split('.')[0])||null;
const altMetin=kod=>{const t=temaBul(kod),m=t?.alt[Number(String(kod).split('.')[1])-1];return m?`${kod} - ${m}`:''};

/* ── kâğıt parçaları ── */
const P=(ic,st='')=>`<p style="margin:0;${st}">${ic}</p>`;
const METIN='text-align:justify;text-indent:12mm;line-height:1.25;';
const HC='box-sizing:border-box;border:1px solid #000!important;padding:1mm 1.6mm!important;vertical-align:middle!important;';
const tablo=(gen,basliklar,satirlar,ortala=[])=>`<table style="width:${gen.reduce((a,b)=>a+b,0)}mm;margin-left:auto;margin-right:auto;"><colgroup>${gen.map(g=>`<col style="width:${g}mm">`).join('')}</colgroup><tbody>${basliklar?`<tr>${basliklar.map((b,i)=>`<td style="width:${gen[i]}mm;${HC}text-align:center;font-weight:bold!important;"><p style="margin:0;">${b}</p></td>`).join('')}</tr>`:''}${satirlar.map(r=>`<tr>${r.map((c,i)=>`<td style="width:${gen[i]}mm;${HC}${ortala.includes(i)?'text-align:center;':''}"><p style="margin:0;">${c}</p></td>`).join('')}</tr>`).join('')}</tbody></table>`;
/* Boşluk satırı: Word tablo çevresindeki kenar boşluğunu tanımaz, paragraf ikisinde de aynı durur. */
const BOS=pt=>`<p style="margin:0;font-size:${pt}pt;line-height:1;">&nbsp;</p>`;
const imza=(satirlar,ust)=>satirlar.map((s,i)=>P(s,`text-align:center;margin-left:105mm;${i?'':`margin-top:${ust}mm;`}`)).join('');
const disi=k=>k.eTur==='dis';
/* Etkinlik adının altına e-Okul bilgisi: Spor (SP.4), Satranç */
const eokulKisa=e=>{const t=temaBul(e.alt||e.tema);return[t&&`${t.ad}${e.alt?` (${e.alt})`:''}`,e.kategori].filter(Boolean).join(', ')};
const etkinlikTablosu=(k,l,eokulu)=>tablo([12,46,46,38,20],['Sıra','Etkinlik','Tarih ve saat',disi(k)?'Düzenleyen kurum':'Yer','Öğrenci sayısı'],l.map((e,i)=>[i+1,`${esc(e.ad)}${eokulu&&eokulKisa(e)?`<br><span style="font-size:10pt;">${esc(eokulKisa(e))}</span>`:''}`,`${cokGun(e)?`${tarih(e.tarih)}<br>${tarih(e.sonTarih)}`:`${tarih(e.tarih)} ${gun(e.tarih)}`}${e.bas||!disi(k)?`<br>${saat(e)}`:''}`,esc((disi(k)?e.kurumAdi:e.yer)||''),e.ogrenciler.length||'']),[0,2,4]);
const SAYFA=80;
const sayfaSayisi=l=>l.reduce((a,e)=>a+Math.max(1,Math.ceil(e.ogrenciler.length/SAYFA)),0);
/* Liste düzeni: 'ayri' her etkinliğe ayrı sayfa, 'tek' hepsi için ayrı sayfada tek ortak liste, 'devam' tek listenin belgenin altında, yeni sayfa açmadan gelmesi. */
const LISTE=[['ayri','Her etkinliğe ayrı sayfa'],['tek','Tek ortak liste, ayrı sayfada'],['devam','Tek liste, belgenin altında aynı sayfada']];
const duzen=(k,l)=>k.liste==='devam'?'devam':k.liste==='tek'&&l.length>1?'tek':'ayri';
/* Etkinliklerin öğrencileri tek listede; katılanlar farklıysa kimin hangi etkinliğe katıldığı sıra numarasıyla yazılır. */
function ortakListe(l){
 const m=new Map();l.forEach((e,i)=>e.ogrenciler.forEach(o=>{const a=o.id||`${o.no}|${o.ad}|${o.sinif}`,x=m.get(a)||{...o,et:[]};x.et.push(i+1);m.set(a,x)}));
 const o=[...m.values()].sort((a,b)=>String(a.sinif).localeCompare(String(b.sinif),'tr',{numeric:true})||Number(a.no||0)-Number(b.no||0)||String(a.ad).localeCompare(String(b.ad),'tr'));
 return{o,farkli:l.length>1&&o.some(x=>x.et.length!==l.length)};
}
const ekYazi=(k,l,ust)=>duzen(k,l)==='devam'?P('Ek: Katılacak Öğrenci Listesi',`margin-top:${ust}mm;`):duzen(k,l)==='tek'?P(`Ek: Katılacak Öğrenci Listesi (${Math.max(1,Math.ceil(ortakListe(l).o.length/SAYFA))} Sayfa)`,`margin-top:${ust}mm;`):P(l.length>1?`Ek: Katılacak Öğrenci Listeleri (${sayfaSayisi(l)} Sayfa)`:`Ek: Katılacak Öğrenci Listesi (${sayfaSayisi(l)} Sayfa)`,`margin-top:${ust}mm;`);
/* Yan yana iki sütun, sayfa başına en çok 80 öğrenci. */
const SAYFA_SONU='<div class="wb-sayfa-sonu" data-wb-sayfa style="break-after:page;page-break-after:always"></div>';
function listeTablosu(o,ad,farkli,yeniSayfa){
 const gen=farkli?[9,12,34,13,16]:[10,14,44,16],bas=['Sıra','No','Adı soyadı','Sınıf',...(farkli?['Etkinlik']:[])],bos=bas.map((_,i)=>i?'':'&nbsp;'),parca=[];
 for(let i=0;i<Math.max(1,o.length);i+=SAYFA)parca.push([i,o.slice(i,i+SAYFA)]);
 return parca.map(([ilk,p],s)=>{
  const n=p.length?Math.ceil(p.length/2):15,h=i=>p[i]?[ilk+i+1,esc(p[i].no),esc(p[i].ad),esc(p[i].sinif),...(farkli?[p[i].et.join(', ')]:[])]:bos;
  return`${yeniSayfa||s?SAYFA_SONU:BOS(16)}<div style="break-inside:avoid;page-break-inside:avoid;"><p style="margin:0;text-align:center;font-weight:bold;font-size:13pt;">KATILACAK ÖĞRENCİ LİSTESİ</p>${P(ad,'text-align:center;margin-bottom:3mm;')}<div style="font-size:10pt;">${tablo([...gen,...gen],[...bas,...bas],Array.from({length:n},(_,i)=>[...h(i),...h(i+n)])).replace(/padding:1mm 1\.6mm/g,'padding:.55mm 1.2mm')}</div></div>`;
 }).join('');
}
function listeler(k,l){
 const d=duzen(k,l);if(d==='ayri')return l.map(e=>listeTablosu(e.ogrenciler,esc(e.ad||NOKTA),false,true)).join('');
 const{o,farkli}=ortakListe(l);
 return listeTablosu(o,l.map((e,i)=>`${l.length>1?`${i+1}. `:''}${esc(e.ad||NOKTA)}`).join(', '),farkli,d==='tek');
}
/* Katılan sınıflar: tek şube ise 6/B, değilse “5, 6 ve 8. sınıflar” */
function katilan(o){
 if(!o.length)return NOKTA;
 const s=[...new Set(o.map(x=>x.sinif).filter(Boolean))];if(!s.length)return`${o.length} öğrenci`;
 if(s.length===1)return`${o.length} öğrenci (${s[0]})`;
 const d=[...new Set(s.map(x=>parseInt(x,10)).filter(Boolean))].sort((a,b)=>a-b);
 return`${o.length} öğrenci (${d.length===1?`${d[0]}. sınıflar`:`${d.slice(0,-1).join(', ')} ve ${d[d.length-1]}. sınıflar`})`;
}
const kagit=ic=>`<div class="wb-kagit" data-wb-kagit style="font-family:'Times New Roman',Times,serif;font-size:12pt;line-height:1.2;color:#000;">${ic}</div>`;
/* b = { okul, yer (… KAYMAKAMLIĞI), mudur, yil, ogretmen, sunan, kulup (… Kulübü) | sinif (6/B), etkinlikler:[{…, ogrenciler:[{no,ad,sinif}]}] }; k = kayıt (tarih, planDisi) */
function dilekce(k,b){
 const l=b.etkinlikler,e=l[0],coklu=l.length>1,ad=`“${esc(e.ad||NOKTA)}”`,kul=esc(b.kulup||NOKTA),snf=esc(b.sinif||'……');
 const kim=b.kulup!==undefined?`Danışmanlığını yürütmekte olduğum ${kul}nün ${b.yil} eğitim ve öğretim yılı`:`Okulumuzun ${b.yil} eğitim ve öğretim yılı sosyal etkinlikler`,sorumlu=b.kulup!==undefined?'':`sorumlu öğretmeni olduğum ${snf} sınıfınca `;
 const kimden=b.kulup!==undefined?`Danışmanlığını yürütmekte olduğum ${kul} öğrencilerinden`:`Sorumlu öğretmeni olduğum ${snf} sınıfı öğrencilerinden`;
 const giris=disi(k)?`${kimden} ekli listede adları yazılı olanlar, ${coklu?'aşağıda bilgileri verilen etkinliklere':`${esc(e.kurumAdi||NOKTA)} tarafından ${neZaman(e)} düzenlenen ${ad} adlı etkinliğe`} okul dışı bireysel etkinlik kapsamında katılmaktadır.${coklu?'':' Etkinliğe ilişkin bilgiler aşağıda sunulmuştur.'}`:coklu?`${kim} çalışma planında ${k.planDisi?'yer almayan':'yer alan'} ve aşağıda bilgileri verilen etkinliklerin ${k.planDisi?'ek planlamaya alınarak ':''}${sorumlu}düzenlenmesi planlanmaktadır. Katılacak öğrencilerin ${duzen(k,l)==='ayri'?'listeleri':'listesi'} ekte sunulmuştur.`
  :`${kim} çalışma planı${k.planDisi?`nda yer almayan ${ad} adlı etkinliğin ek planlamaya alınarak ${sorumlu}${neZaman(e)}`:` kapsamında, ${sorumlu}${neZaman(e)} ${ad}`} düzenlenmesi planlanmaktadır. Etkinliğe ilişkin bilgiler aşağıda, katılacak öğrencilerin listesi ekte sunulmuştur.`;
 const istek=`Söz konusu ${coklu?'etkinliklerin':'etkinliğin'} Millî Eğitim Bakanlığı Eğitim Kurumları Sosyal Etkinlikler Yönetmeliği${disi(k)?' kapsamında değerlendirilebilmesi':'’nin 13 üncü maddesi uyarınca gerçekleştirilebilmesi'} için gerekli olurun alınması ve e-Okul Sosyal Etkinlik Modülüne işlenmek üzere olurun tarih ve sayısının tarafıma bildirilmesi hususunda gereğini bilgilerinize arz ederim.`;
 const im=imza([tarih(k.tarih),`<br>${esc(b.ogretmen||NOKTA)}`,b.kulup!==undefined?'Danışman Öğretmen':'Sorumlu Öğretmen'],6);
 const t=temaBul(e.alt||e.tema);
 const bilgi=coklu?'':`${BOS(20)}${tablo([42,120],null,[...(disi(k)?[['Düzenleyen kurum',esc([e.kurumAdi,e.kurum].filter(Boolean).join(', '))],...(e.yer||e.bas?[['Yer ve saat',esc([e.yer,e.bas&&saat(e)].filter(Boolean).join(', '))]]:[])]:[['Yer ve saat',`${esc(e.yer||NOKTA)}, ${saat(e)}`],...(e.kulupAdlari?.length>1?[['Düzenleyen kulüpler',esc(e.kulupAdlari.join(', '))]]:[])]),['Katılacak öğrenciler',esc(katilan(e.ogrenciler))],['Tema',esc(t?.ad||'')],['Alt hedef',esc(altMetin(e.alt))],['e-Okul kategorisi',esc(e.kategori||'')]].map(r=>[r[0],r[1]||'&nbsp;']))}`;
 return kagit(`${P(`${esc(buyuk(b.okul))||NOKTA} MÜDÜRLÜĞÜNE`,'text-align:center;margin-top:8mm;margin-bottom:9mm;')}${P(giris,METIN)}${coklu?`${BOS(10)}${etkinlikTablosu(k,l,true)}${BOS(10)}`:''}${P(istek,METIN)}${im}${bilgi}${ekYazi(k,l,9)}${listeler(k,l)}`);
}
function olur(k,b){
 const l=b.etkinlikler,e=l[0],coklu=l.length>1,kl=b.kulup!==undefined,ad=esc(e.ad||NOKTA),og=esc(b.ogretmen||NOKTA),gorevli=kl?'danışman öğretmenin':'sorumlu öğretmenin';
 const kimlik=kl?esc(b.kulup||NOKTA):`${esc(b.sinif||'……')} Sınıfı`,konu=coklu?`${kimlik} Etkinlikleri`:`${kimlik} Etkinliği (${ad})`;
 const plan=`${kl?'kulübün':'okulumuzun sosyal etkinlikler'} yıllık çalışma planında yer ${k.planDisi?'almayan':'alan'}`,yer=e.disarida?`okul dışında (${esc(e.yer||NOKTA)})`:`okulumuz ${esc(yerde(e.yer))}`;
 const bas=`Okulumuz ${kimlik} ${kl?'Danışman':'Sorumlu'} Öğretmeni ${og} ilgi (b) dilekçesi ile`;
 const p1=disi(k)?`${bas} ekli ${duzen(k,l)==='ayri'&&coklu?'listelerde':'listede'} adları yazılı ${coklu?'':`${e.ogrenciler.length||'……'} `}öğrenci${coklu?'lerin':'nin'}, ${coklu?'aşağıda bilgileri verilen etkinliklere':`${esc(e.kurumAdi||NOKTA)} tarafından ${neZaman(e)} düzenlenen “${ad}” adlı etkinliğe`} okul dışı bireysel etkinlik kapsamında katıldığını bildirmiştir.`:`${bas} ${plan} ${coklu?'ve aşağıda bilgileri verilen etkinlikleri düzenlemek istediğini bildirmiştir.':`“${ad}”${e.ad?belirtme(e.ad):' etkinliğini'} ${neZaman(e)} ${saat(e)} saatleri arasında ${yer} düzenlemek istediğini bildirmiştir.`}`;
 const n=e.ogrenciler.length||'……',katilim=coklu?`ekli ${duzen(k,l)==='ayri'?'listelerde':'listede'} adları yazılı öğrencilerin katılımıyla`:`ekli listede adları yazılı ${n} öğrencinin katılımıyla`;
 const p2=disi(k)?`Söz konusu ${coklu?'etkinliklerin':'etkinliğin'} ilgi (a) Yönetmelik kapsamında değerlendirilmesi ve öğrencilerin e-Okul Sosyal Etkinlik Modülüne işlenmesi uygun görülmektedir.`:`Söz konusu ${coklu?'etkinliklerin':'etkinliğin'} ${k.planDisi?`ilgi (a) Yönetmelik’in 14 üncü maddesinin ikinci fıkrasının (b) bendi uyarınca ek planlamaya alınması ve ${gorevli} gözetim ve sorumluluğunda, ${katilim}`:`ilgi (a) Yönetmelik kapsamında, ${gorevli} gözetim ve sorumluluğunda ve ${katilim}`} yapılması uygun görülmektedir.`;
 const satir=(a,c,ek='')=>`<tr><td style="width:16mm;border:0 none;vertical-align:top;">${a}</td><td style="width:4mm;border:0 none;vertical-align:top;">:</td><td style="width:${ek===null?150:95}mm;border:0 none;vertical-align:top;">${c}</td>${ek===null?'':`<td style="width:55mm;border:0 none;text-align:right;vertical-align:top;">${ek}</td>`}</tr>`;
 const sayi=k.olurSayisi?esc(k.olurSayisi):'E-........-........-........',ot=k.olurTarihi?tarih(k.olurTarihi):'...../...../20.....';
 return kagit(`${['T.C.',esc(b.yer||''),`${esc(buyuk(b.okul))} MÜDÜRLÜĞÜ`].filter(Boolean).map(x=>P(x,'text-align:center;')).join('')}${BOS(20)}<table style="width:170mm;"><colgroup><col style="width:16mm"><col style="width:4mm"><col style="width:95mm"><col style="width:55mm"></colgroup><tbody>${satir('Sayı',sayi,ot)}${satir('Konu',konu)}</tbody></table>${P('MÜDÜRLÜK MAKAMINA','text-align:center;margin-top:9mm;margin-bottom:8mm;')}<table style="width:170mm;"><colgroup><col style="width:16mm"><col style="width:4mm"><col style="width:150mm"></colgroup><tbody>${satir('İlgi','a) Millî Eğitim Bakanlığı Eğitim Kurumları Sosyal Etkinlikler Yönetmeliği.<br>'+`b) ${og}${b.ogretmen?tamlayan(b.ogretmen):'’ın'} ${tarih(k.tarih)} tarihli dilekçesi.`,null)}</tbody></table>${P(p1,`${METIN}margin-top:5mm;`)}${coklu?`${BOS(10)}${etkinlikTablosu(k,l)}${BOS(10)}`:''}${P(p2,METIN)}${P('Makamlarınızca da uygun görüldüğü takdirde olurlarınıza arz ederim.',METIN)}${imza([esc(b.sunan||NOKTA),'Müdür Yardımcısı'],12)}${P('OLUR','text-align:center;margin-top:12mm;margin-bottom:10mm;')}${P(esc(b.mudur||NOKTA),'text-align:center;')}${P('Okul Müdürü','text-align:center;')}${ekYazi(k,l,12)}${listeler(k,l)}`);
}
/* ── e-Okul’a giriş özeti ──
 * Her etkinlik için e-Okul ekranındaki sırayla [alan, değer, kopyalanır mı] ve sınıflara ayrılmış öğrenciler. Ek-1 onayı elle yazılmadıysa olurdan gelir. */
const egik=v=>v?tarih(v).replace(/\./g,'/'):'';
const ek1=k=>({tarih:k.ek1Tarih||k.olurTarihi||'',sayi:k.ek1Sayi||k.olurSayisi||''});
const eokul=(k,l)=>l.map(e=>{
 const t=temaBul(e.alt||e.tema),o=ek1(k),s=new Map();e.ogrenciler.forEach(x=>s.set(x.sinif||'Sınıfı yok',[...(s.get(x.sinif||'Sınıfı yok')||[]),x]));
 return{id:e.id,ad:e.ad,satirlar:[['Etkinlik Türü',TURLER[disi(k)?1:0][1]],...(disi(k)?[['Düzenleyen/Onaylayan Kurum/Kuruluş',e.kurum],['Kurum-Kuruluş Adı',e.kurumAdi,true]]:[]),['Etkinlik Teması',t?.ad||''],['Alt Hedef',altMetin(e.alt)],['Etkinlik Kategorisi',e.kategori],['Etkinlik Adı',e.ad,true],...(disi(k)?[]:[['Etkinliği Düzenleyen Kulüp(ler)',(e.kulupAdlari||[]).join(', ')]]),['Başlama Tarihi',egik(e.tarih),true],['Bitiş Tarihi',egik(e.sonTarih||e.tarih),true],['Ek-1 Onay Tarihi',egik(o.tarih),true],['Ek-1 Onay Sayısı',o.sayi,true]],siniflar:[...s]};
});
/* ── kayıt ── */
const bosEtkinlik=(id=Date.now().toString(36)+Math.random().toString(36).slice(2,5))=>({id,ad:'',tarih:'',sonTarih:'',bas:'',bit:'',yer:'',disarida:false,kurum:'',kurumAdi:'',kulupler:[],tema:'',alt:'',kategori:'',ogr:null});
const ALANLAR=['id','ad','tarih','sonTarih','bas','bit','yer','disarida','kurum','kurumAdi','kulupler','tema','alt','kategori','ogr'];
const temizEtkinlik=e=>Object.fromEntries(ALANLAR.map(a=>[a,a==='disarida'?!!e?.[a]:a==='kulupler'?(Array.isArray(e?.kulupler)?e.kulupler.map(String):[]):a==='ogr'?(Array.isArray(e?.ogr)?e.ogr.map(String):null):String(e?.[a]??'').trim()]));
/* Belge verilmeden önce doldurulması gerekenler. */
function eksikler(k){
 const x=[];if(k.kapsam==='kulup'&&!k.kulupId)x.push('kulüp');if(k.kapsam==='sinif'&&!k.sinifId)x.push('sınıf');
 k.etkinlikler.forEach((e,i)=>{const on=k.etkinlikler.length>1?`${i+1}. etkinliğin `:'';if(!e.ad)x.push(`${on}adı`);if(!e.tarih)x.push(`${on}tarihi`);else if(e.sonTarih&&e.sonTarih<e.tarih)x.push(`${on}bitiş tarihi (başlama tarihinden önce olamaz)`)});
 return x;
}
const api={LISTE,TEMALAR,TURLER,KURUMLAR,YERLER,ek1,eokul,tamlayan,belirtme,yerde,tarih,gun,saat,temaBul,altMetin,katilan,dilekce,olur,bosEtkinlik,temizEtkinlik,eksikler,sayfaSayisi};
global.EtkinlikIzniCore=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
