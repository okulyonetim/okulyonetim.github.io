/* Servis detayı: öğrenci satırındaki "Taşı" ile tek adımda başka servise geçiş. */
const fs=require('fs'),assert=require('assert');
const {assetVersion,cacheVersion}=require('./helpers/version-contract');
const src=fs.readFileSync('js/modules/transport.js','utf8');
const css=fs.readFileSync('css/design-system-base.css','utf8');
const loader=fs.readFileSync('js/app-loader.js','utf8');
const sw=fs.readFileSync('service-worker.js','utf8');
const index=fs.readFileSync('index.html','utf8');
const ds=fs.readFileSync('css/design-system.css','utf8');

const row=src.slice(src.indexOf('function serviceDetailStudentRow'),src.indexOf('function serviceDetail()'));
assert(row.includes('data-transport-move-student')&&row.includes('data-transport-remove-student'),'Satırda hem Taşı hem Çıkar düğmesi olmalı.');
assert(row.includes('class="ka-transport-student-actions"')&&row.indexOf('data-transport-move-student')<row.indexOf('data-transport-remove-student'),'Taşı ve Çıkar tek eylem kabında, Taşı önce gelmeli.');
assert(/canEditServices\(\)\?`<div class="ka-transport-student-actions">/.test(row),'Düğmeler yalnız servis düzenleme yetkisi olana görünmeli.');

const fn=src.slice(src.indexOf('function openMoveStudent'),src.indexOf('function classOptions'));
assert(fn.length>200,'openMoveStudent bulunmalı.');
assert(fn.includes('if(!canEditServices())return;'),'Taşıma yetki kontrolü olmalı.');
assert(fn.includes("String(s.id)!==String(fromId)"),'Mevcut servis hedef listesinde olmamalı.');
assert(fn.includes('Taşınacak başka servis yok'),'Başka servis yoksa kullanıcı bilgilendirilmeli.');
assert(fn.includes('window.TasimaService.ogrencileriServiseAta([studentId],to.id,serviceName(to))'),'Atama mevcut TasimaService ile yapılmalı (yetki + yerel veri akışı).');
assert(fn.includes('servisKaydet(from.id,{baskanlar:next})'),'Eski servisteki başkanlık kaldırılmalı (Çıkar ile aynı davranış).');
assert(fn.includes('apply.disabled=true')&&fn.includes('apply.disabled=false'),'Çift dokunuşa karşı düğme kilitlenmeli, hatada açılmalı.');
assert(fn.includes('requestAnimationFrame(()=>openServiceDetail(fromId))'),'Taşıdıktan sonra servis listesi yenilenmeli.');
assert(fn.includes('role="dialog"')&&fn.includes('aria-labelledby="transportMoveTitle"')&&fn.includes('name="transportMoveTarget"'),'Seçim penceresi erişilebilir ve tek seçimli olmalı.');
assert(src.includes("openMoveStudent(serviceDetailId,b.dataset.transportMoveStudent)"),'Düğme olayı bağlanmalı.');

for(const token of ['.ka-transport-student-actions{display:flex','.ka-transport-student-actions>[data-transport-move-student]{','.ka-transport-student-actions{flex-direction:column;align-items:stretch}'])assert(css.includes(token),`Taşı düğmesi CSS kuralı eksik: ${token}`);
assert(!css.includes('.ka-transport-student-row>[data-transport-remove-student]'),'Çıkar düğmesi kuralları eylem kabına taşındı; eski doğrudan-çocuk seçici kalmamalı.');

assert(assetVersion(loader,'js/modules/transport.js')>=958&&assetVersion(sw,'js/modules/transport.js')>=958,'transport.js sürümü artırılmalı.');
assert(assetVersion(ds,'design-system-base.css')>=1392&&assetVersion(sw,'css/design-system-base.css')>=1392,'design-system-base.css sürümü artırılmalı.');
assert(assetVersion(index,'js/core/shell-ui.js')>=1135&&assetVersion(sw,'js/core/shell-ui.js')>=1135,'shell-ui.js sürümü artırılmalı.');
assert(cacheVersion(sw)>0);
console.log('Servis detayı: öğrenci servis değiştirme (Taşı) başarılı.');
