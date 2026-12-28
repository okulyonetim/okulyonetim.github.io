/* Koruk Asistan — Sosyal Etkinlik çekirdeği: plan satırları, öneriler, gündem (DOM kullanmaz). */
(function(global){
'use strict';
const AYLAR=['Eylül','Ekim','Kasım','Aralık','Ocak','Şubat','Mart','Nisan','Mayıs','Haziran'];
const ALANLAR=['Bilimsel','Sosyal','Kültürel','Sanatsal','Sportif','Toplum hizmeti','Belirli gün'];
const TOPLUM_ALANLARI=['Çevre','Eğitim','Sağlık','Spor','Kültür','Sosyal hizmet'];
const ONERILER={
 'Bilimsel':['Sınıf içi deney günü','Bilim şenliği hazırlığı','Zekâ oyunları turnuvası','Gözlemevi veya bilim merkezi tanıtımı','Basit robot ve kodlama atölyesi'],
 'Sosyal':['Meslek tanıtım buluşmaları','Okul panosu yayın ekibi','Güvenli internet söyleşisi','Geri dönüşüm kampanyası','Akran dayanışması çalışması'],
 'Kültürel':['Sınıflar arası münazara','Yazar söyleşisi','Kitap okuma buluşması','Müze veya tarihî yer gezisi','Okul dergisi çalışması'],
 'Sanatsal':['Resim sergisi','Kısa tiyatro gösterisi','Müzik dinletisi','El sanatları atölyesi','Fotoğraf çalışması'],
 'Sportif':['Sınıflar arası voleybol turnuvası','Geleneksel çocuk oyunları günü','Satranç turnuvası','Doğa yürüyüşü','Masa tenisi turnuvası'],
 'Toplum hizmeti':['Okul bahçesinde fidan dikimi','Kitap toplama kampanyası','Huzurevi ziyareti','Sokak hayvanları için mama ve su noktası','Çevre temizliği']
};
const GUNDEM=[
 ['Açılış ve yoklama','Üyeler toplantıya katılmış, gündem kabul edilmiştir.'],
 ['Kurulun oluşturulması ve görev paylaşımı','Görevler üyeler arasında paylaştırılmıştır.'],
 ['Yıllık çalışma planı','Planın eylül ayı içinde müdürlük onayına sunulmasına karar verilmiştir.'],
 ['Öğrenci kulüpleri','Her öğrencinin bir kulübe üye olmasına ve kayıtların e-Okul’a işlenmesine karar verilmiştir.'],
 ['Toplum hizmeti çalışmaları','Planlanan toplum hizmeti çalışmalarının yürütülmesine ve izlenmesine karar verilmiştir.'],
 ['Gezi ve yarışmalar','İzin ve güvenlik işlemlerinin etkinlikten önce tamamlanmasına karar verilmiştir.'],
 ['Belirli gün ve haftalar','Gün ve haftaların sorumlu öğretmenlere ve kulüplere dengeli dağıtılmasına karar verilmiştir.'],
 ['Dilek ve kapanış','Gündem maddeleri görüşülerek toplantı kapatılmıştır.']
];
/* Belgeler yönetime özel oy_idariBilgiler koleksiyonunda, sosyal- önekiyle durur. */
const kimlik=(yil,kademe,id)=>`sosyal-${yil}_${kademe}_${id}`;
function kayitlar(satirlar,yil,kademe){
 const on=kimlik(yil,kademe,''),m={};
 for(const x of satirlar||[])if(String(x.id||'').startsWith(on))m[String(x.id).slice(on.length)]=x;
 return m;
}
/* Yıllık plan: hazır belirli günler + eklenen faaliyetler; kaydedilmiş değişiklik katalogdakinin üstüne yazılır, silinen çıkar. Aylar öğretim yılı sırasında. */
function plan(katalog,kayit){
 const l=[];
 for(const k of katalog||[])l.push({id:k.id,ay:k.ay,ad:k.ad,tarih:k.kaynakTarih||'',alan:'Belirli gün',...alanlar(kayit[`f_${k.id}`])});
 const var_=new Set(l.map(x=>x.id));
 for(const [a,v] of Object.entries(kayit))if(a.startsWith('f_')&&!var_.has(a.slice(2))&&v.ad)l.push({id:a.slice(2),ay:v.ay,ad:v.ad,tarih:'',alan:'Sosyal',...alanlar(v),ozel:true});
 return l.filter(x=>!x.silindi&&AYLAR.includes(x.ay)).sort((a,b)=>AYLAR.indexOf(a.ay)-AYLAR.indexOf(b.ay));
}
function alanlar(v){const o={};for(const a of ['ay','ad','tarih','alan','sorumlu','katilan','silindi'])if(v&&v[a]!==undefined)o[a]=v[a];return o}
const toplum=kayit=>Object.entries(kayit).filter(([a,v])=>a.startsWith('t_')&&!v.silindi&&v.ad).map(([a,v])=>({...v,id:a.slice(2)})).sort((a,b)=>AYLAR.indexOf(a.ay)-AYLAR.indexOf(b.ay)||String(a.ad).localeCompare(String(b.ad),'tr'));
const api={AYLAR,ALANLAR,TOPLUM_ALANLARI,ONERILER,GUNDEM,kimlik,kayitlar,plan,toplum};
global.SosyalEtkinlikCore=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
