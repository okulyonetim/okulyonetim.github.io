/* Koruk Asistan — e-Okul "Sınav ve Proje Tarihleri" listesini yazılı sınav takvimine aktarma.
 * e-Okul'a bağlanmaz: kullanıcı ekrandan kopyaladığı metni yapıştırır (sayfanın tamamı da olur), satırlar metnin içinden seçilir.
 * Sınıf ve ders uygulamadakilerle eşleştirilir, öğretmen ders programından bulunur; kayıttan önce liste gösterilir.
 * Aynı sınıf + ders + dönem + yazılı sırası varsa yeni kayıt açılmaz, yalnız tarihi güncellenir. */
(function(global){'use strict';
const buyuk=v=>String(v??'').toLocaleUpperCase('tr');
/* Karşılaştırma anahtarı: yazım ve işaret farkları (Kur`an / Kur'an, I / İ) silinir */
const sade=v=>buyuk(v).replace(/[İI]/g,'I').replace(/[^A-ZÇĞÖŞÜ0-9]/g,'');
const secmeli=v=>/^SEÇ(MELI|\b|\.)/.test(buyuk(v).replace(/İ/g,'I').trim());
const dersKok=v=>sade(buyuk(v).replace(/^\s*SEÇ(MELİ|MELI|\.)?\s*/,''));
const ES=[['YABANCI DİL','İNGİLİZCE'],['YABANCI DİL','YABANCI DİL (İNGİLİZCE)'],['T.C. İNKILAP TARİHİ VE ATATÜRKÇÜLÜK','İNKILAP TARİHİ'],['T.C. İNKILAP TARİHİ VE ATATÜRKÇÜLÜK','T.C. İNKILAP TARİHİ'],['T.C. İNKILAP TARİHİ VE ATATÜRKÇÜLÜK','İNKILAP TARİHİ VE ATATÜRKÇÜLÜK'],['BİLİŞİM TEKNOLOJİLERİ VE YAZILIM','BİLİŞİM'],['DİN KÜLTÜRÜ VE AHLAK BİLGİSİ','DİN'],['DİN KÜLTÜRÜ VE AHLAK BİLGİSİ','DKAB']].map(a=>a.map(sade));
const KUCUK=new Set(['ve','ile']),DUZELT={KERIM:'KERİM',ETKINLIKLER:'ETKİNLİKLER'};
/* SEÇMELİ KUR`AN-I KERIM → Seçmeli Kur'an-ı Kerim */
const dersYaz=v=>String(v).replace(/[`´’]/g,"'").trim().split(/\s+/).map((k,i)=>{const s=(DUZELT[k]||k).toLocaleLowerCase('tr');return i&&KUCUK.has(s)?s:/^t\.c\.?$/.test(s)?'T.C.':s.charAt(0).toLocaleUpperCase('tr')+s.slice(1)}).join(' ');
const sinifKey=v=>{const m=buyuk(v).replace(/SINIF[IİL]*|ŞUBE(Sİ)?/g,' ').match(/(\d{1,2})\D*?([A-ZÇĞİÖŞÜ])(?![A-ZÇĞİÖŞÜ])/);return m?`${m[1]}${m[2]}`:sade(v)};
/* metin → {satirlar:[{sinif:'8A',sinifAd:'8-A',ders,no,tarih}], proje} */
function oku(metin){
 const t=String(metin||'').replace(/\s+/g,' '),re=/(\d{1,2})\.\s*Sınıf\s*\/\s*([A-ZÇĞİÖŞÜ]+)\s*Şubesi\s+((?:(?!\d{1,2}\.\s*Sınıf).)+?)\s+(\d)\.\s*(Sınav|Proje)\s+(\d{2})[\/.](\d{2})[\/.](\d{4})/gu,satirlar=[],var_=new Set();let m,proje=0;
 while((m=re.exec(t))){
  if(m[5]==='Proje'){proje++;continue}
  const s={sinif:m[1]+m[2],sinifAd:`${m[1]}-${m[2]}`,ders:m[3].trim(),no:Number(m[4]),tarih:`${m[8]}-${m[7]}-${m[6]}`},k=[s.sinif,sade(s.ders),s.no].join('|');
  if(Number.isNaN(Date.parse(s.tarih))||var_.has(k))continue;var_.add(k);satirlar.push(s);
 }
 return{satirlar,proje};
}
/* Ders adı uygulamadaki adlardan hangisi? Önce birebir, sonra bilinen eş adlar, sonra baş kısmı aynı olan tek ders. Seçmeli ders seçmeli olmayanla eşleşmez. */
function dersBul(ad,adlar){
 const k=dersKok(ad),s=secmeli(ad),l=[...new Set(adlar.filter(Boolean))];
 const tam=l.filter(x=>dersKok(x)===k);if(tam.length)return tam.find(x=>secmeli(x)===s)||tam[0];
 const es=ES.filter(e=>e[0]===k).map(e=>e[1]),e=l.find(x=>es.includes(sade(x)));if(e)return e;
 const bas=l.filter(x=>{const y=dersKok(x);return secmeli(x)===s&&y.length>=4&&(k.startsWith(y)||y.startsWith(k))});
 return bas.length===1?bas[0]:'';
}
const donem=t=>{const a=Number(t.slice(5,7));return a>=2&&a<=8?'2. Dönem':'1. Dönem'};
const gunFark=(a,b)=>Math.abs(Date.parse(a)-Date.parse(b))/864e5;
const liste=s=>String(s.siniflar||s.sinif||'').split(',').map(x=>x.trim()).filter(Boolean);
/* satırlar + uygulama verisi → [{…, sinif, ders, durum:'yeni'|'degisti'|'ayni'|'elle'|'sinifyok', kayit}] */
function esle(satirlar,v){
 return satirlar.map(s=>{
  const sinif=v.siniflar.find(x=>sinifKey(x)===s.sinif)||'',d=donem(s.tarih),sira=`${s.no}. Yazılı`;
  const prog=v.program.filter(x=>sinifKey(x.sinif)===s.sinif).map(x=>x.ders),bulunan=dersBul(s.ders,prog)||dersBul(s.ders,v.dersler),ders=bulunan||dersYaz(s.ders);
  const o={...s,sinif,ders,eokul:s.ders,bilinmiyor:!bulunan,donem:d,sira};if(!sinif)return{...o,durum:'sinifyok'};
  const k=v.sinavlar.find(x=>(x.donem||'1. Dönem')===d&&(x.yaziliSirasi||'1. Yazılı')===sira&&liste(x).some(y=>sinifKey(y)===s.sinif)&&(dersKok(x.ders)===dersKok(ders)||dersBul(s.ders,[x.ders]))&&(!x.tarih||gunFark(x.tarih,s.tarih)<150));
  if(!k)return{...o,durum:'yeni'};
  return{...o,ders:k.ders,bilinmiyor:false,kayit:k,durum:k.tarih===s.tarih?'ayni':liste(k).length>1?'elle':'degisti'};
 });
}
/* ── ekran ── */
function open(g){
 const{esc,toast}=g,tarih=v=>g.date(v),ov=g.modal("e-Okul'dan Aktar",`<ol class="ka-eos-adim"><li>e-Okul’da <b>Not İşlemleri › Sınav Tarihleri</b> ekranında sınıfı seçin.</li><li>Sayfada bir yazıya uzun basıp <b>Tümünü seç</b>, sonra <b>Kopyala</b> deyin.</li><li>Aşağıya yapıştırın. Birden fazla sınıfı alt alta yapıştırabilirsiniz.</li></ol>
<label class="ka-field"><span class="ka-field__label">e-Okul’dan kopyalanan metin</span><textarea rows="6" data-eos-metin placeholder="8. Sınıf / A Şubesi  MATEMATİK  2. Sınav  04/01/2027"></textarea></label>
<div class="ka-row ka-wrap"><button class="ka-btn ka-btn--secondary" type="button" data-eos-pano>Panodan yapıştır</button><label class="ka-field"><span class="ka-field__label">Hangi yazılılar</span><select data-eos-no><option value="">Hepsi</option><option value="1">1. Yazılı</option><option value="2">2. Yazılı</option><option value="3">3. Yazılı</option></select></label></div><div class="ka-stack" data-eos-liste aria-live="polite"></div>`);
 ov.classList.add('ka-written-modal-backdrop');ov.querySelector('.ka-modal').classList.add('ka-written-modal');
 const q=s=>ov.querySelector(s),btn=q('[data-save]'),metin=q('[data-eos-metin]'),kutu=q('[data-eos-liste]');let l=[];
 const say=()=>{const n=kutu.querySelectorAll('[data-eos-sec]:checked').length;btn.disabled=!n;btn.textContent=n?`${n} sınavı kaydet`:'Kaydet'};
 const satir=(x,i)=>{
  const bilgi=x.durum==='ayni'?'Kayıtlı, tarihi aynı':x.durum==='degisti'?`Tarihi değişecek: ${x.kayit.tarih?tarih(x.kayit.tarih):'tarih yok'} → ${tarih(x.tarih)}`:x.durum==='elle'?'Birden çok sınıfla kayıtlı; tarihini Düzenle’den değiştirin':x.durum==='sinifyok'?'Bu sınıf uygulamada yok':'',sec=x.durum==='yeni'||x.durum==='degisti';
  const dersler=x.bilinmiyor?`<label class="ka-field"><span class="ka-field__label">Ders listenizde bulunamadı; isterseniz karşılığını seçin</span><select data-eos-ders="${i}"><option value="">“${esc(x.ders)}” adıyla kaydet</option>${g.dersler().map(a=>`<option>${esc(a)}</option>`).join('')}</select></label>`:'';
  return`<li><label class="ka-check"><input type="checkbox" ${sec?`data-eos-sec="${i}" checked`:'disabled'}><span><b>${esc(x.ders)}</b> ${esc(x.sira)}, ${esc(tarih(x.tarih))}${bilgi?`<small>${esc(bilgi)}</small>`:''}</span></label>${sec?dersler:''}</li>`};
 const ciz=()=>{
  const r=oku(metin.value),no=Number(q('[data-eos-no]').value);l=esle(r.satirlar.filter(x=>!no||x.no===no),g.veri());
  if(!metin.value.trim())kutu.innerHTML='';
  else if(!l.length)kutu.innerHTML=`<p class="ka-muted">${r.satirlar.length?'Seçilen yazılı bu metinde yok.':'Metinde sınav satırı bulunamadı. e-Okul’daki listeyi sınıf, ders, tür ve tarihiyle birlikte kopyalayın.'}</p>`;
  else{const grup=new Map();l.forEach((x,i)=>{const a=x.sinif||x.sinifAd;if(!grup.has(a))grup.set(a,[]);grup.get(a).push(satir(x,i))});kutu.innerHTML=[...grup].map(([a,s])=>`<section class="ka-eos-sinif"><h3>${esc(a)} <small>${s.length} sınav</small></h3><ul>${s.join('')}</ul></section>`).join('')}
  say();
 };
 let z=0;metin.addEventListener('input',()=>{clearTimeout(z);z=setTimeout(ciz,250)});q('[data-eos-no]').addEventListener('change',ciz);kutu.addEventListener('change',say);
 q('[data-eos-pano]').onclick=async()=>{try{const t=await navigator.clipboard.readText();if(!t.trim())return toast?.('Panoda yazı yok.');metin.value=(metin.value.trim()?metin.value.trim()+'\n':'')+t;ciz()}catch(_){metin.focus();toast?.('Panoya erişilemedi; kutuya uzun basıp Yapıştır deyin.')}};
 btn.onclick=async()=>{
  const sec=[...kutu.querySelectorAll('[data-eos-sec]:checked')].map(c=>{const i=Number(c.dataset.eosSec);return{...l[i],ders:kutu.querySelector(`[data-eos-ders="${i}"]`)?.value||l[i].ders}});if(!sec.length)return;
  btn.disabled=true;let yeni=0,guncel=0;const hata=[];
  for(const x of sec){btn.textContent=`Kaydediliyor ${yeni+guncel+hata.length+1}/${sec.length}`;try{await g.kaydet(x);x.kayit?guncel++:yeni++}catch(e){hata.push(`${x.sinif} ${x.ders}: ${e?.message==='sahip-degil'?'kaydı ekleyen kişi değilsiniz':e?.message||e}`)}}
  toast?.([yeni&&`${yeni} sınav eklendi`,guncel&&`${guncel} sınavın tarihi güncellendi`,hata.length&&`${hata.length} sınav kaydedilemedi`].filter(Boolean).join(', ')+'.');
  if(!hata.length)return ov.remove();
  ciz();kutu.insertAdjacentHTML('afterbegin',`<div class="ka-muted"><b>Kaydedilemeyenler</b><ul>${hata.map(h=>`<li>${esc(h)}</li>`).join('')}</ul></div>`);
 };
 ciz();
}
const api={oku,esle,dersBul,dersYaz,sinifKey,donem,open};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.EokulSinav=api;
})(typeof window!=='undefined'?window:globalThis);
